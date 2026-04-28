const state = {
  books: [],
  orders: [],
  editingBookId: null,
  deletingBookId: null,
  viewingOrderId: null,
};

let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function refreshAll() {
  await Promise.all([refreshBooks(), refreshOrders()]);
}

async function refreshBooks() {
  const booksResponse = await BooksAPI.list();
  state.books = booksResponse.data || [];
  renderBooks();
  renderStats();
}

async function refreshOrders() {
  const ordersResponse = await OrdersAPI.list();
  state.orders = ordersResponse.data || [];
  renderOrders();
  renderStats();
}

function renderStats() {
  document.getElementById('statTotalBooks').textContent = state.books.length;
  document.getElementById('statTotalOrders').textContent = state.orders.length;
  document.getElementById('statTotalRevenue').textContent = `RM ${state.orders.reduce((sum, order) => sum + Number(order.total || order.total_amount || 0), 0).toFixed(0)}`;
  document.getElementById('statLowStock').textContent = state.books.filter((book) => Number(book.stock_quantity || 0) <= 3).length;
}

function renderBooks() {
  const tbody = document.getElementById('booksTableBody');
  const kw = (document.getElementById('bookSearch').value || '').trim().toLowerCase();
  const category = document.getElementById('bookCategoryFilter').value;
  const stock = document.getElementById('bookStockFilter').value;
  const list = state.books.filter((book) => {
    const qty = Number(book.stock_quantity || 0);
    return (
      (!kw ||
        String(book.title || '').toLowerCase().includes(kw) ||
        String(book.author || '').toLowerCase().includes(kw)) &&
      (!category || book.category === category) &&
      (!stock ||
        (stock === 'out' && qty === 0) ||
        (stock === 'low' && qty > 0 && qty <= 3) ||
        (stock === 'in' && qty > 3))
    );
  });

  document.getElementById('bookCategoryFilter').innerHTML = '<option value="">All Categories</option>';
  [...new Set(state.books.map((book) => book.category).filter(Boolean))].forEach((item) => {
    const option = document.createElement('option');
    option.value = item;
    option.textContent = item;
    document.getElementById('bookCategoryFilter').append(option);
  });

  tbody.innerHTML = '';
  list.forEach((book) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${esc(book.title)}</strong><br><span>${esc(book.isbn || '-')}</span></td>
      <td>${esc(book.author)}</td>
      <td><span class="pill">${esc(book.category)}</span></td>
      <td><strong style="color:#a855f7;">${formatMoney(book.price)}</strong></td>
      <td>${Number(book.stock_quantity || 0)}</td>
      <td>${esc(book.publisher || '-')} ${book.year ? `(${book.year})` : ''}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-outline btn-icon edit-btn">Edit</button>
          <button class="btn btn-danger btn-icon del-btn">Delete</button>
        </div>
      </td>`;
    tr.querySelector('.edit-btn').addEventListener('click', () => openBookModal(book));
    tr.querySelector('.del-btn').addEventListener('click', () => openDeleteModal(book));
    tbody.append(tr);
  });
}

function renderOrders() {
  const tbody = document.getElementById('ordersTableBody');
  const kw = (document.getElementById('orderSearch').value || '').trim().toLowerCase();
  const status = document.getElementById('orderStatusFilter').value;
  const list = state.orders.filter((order) => {
    return (
      (!kw ||
        String(order._id || '').toLowerCase().includes(kw) ||
        String(order.user_email || '').toLowerCase().includes(kw)) &&
      (!status || order.status === status)
    );
  });

  tbody.innerHTML = '';
  list.forEach((order) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><code>${esc(order._id)}</code></td>
      <td>${esc(order.user_email || order.user_name || '-')}</td>
      <td style="text-align:center;">${(order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</td>
      <td><strong style="color:#a855f7;">${formatMoney(order.total || order.total_amount)}</strong></td>
      <td><span class="order-status ${esc(order.status)}">${esc(order.status)}</span></td>
      <td>${formatDate(order.created_at || order.createdAt)}</td>
      <td><button class="btn btn-outline btn-icon view-btn">View</button></td>`;
    tr.querySelector('.view-btn').addEventListener('click', () => openOrderModal(order));
    tbody.append(tr);
  });
}

function openBookModal(book = null) {
  state.editingBookId = book?._id || null;
  document.getElementById('bookModalTitle').textContent = book ? 'Edit Book' : 'Add New Book';
  document.getElementById('saveBookLabel').textContent = book ? 'Save Changes' : 'Add Book';
  document.getElementById('fTitle').value = book?.title || '';
  document.getElementById('fAuthor').value = book?.author || '';
  document.getElementById('fCategory').value = book?.category || '';
  document.getElementById('fPrice').value = book?.price || '';
  document.getElementById('fStock').value = book?.stock_quantity || 0;
  document.getElementById('fIsbn').value = book?.isbn || '';
  document.getElementById('fPublisher').value = book?.publisher || '';
  document.getElementById('fYear').value = book?.year || '';
  document.getElementById('fDescription').value = book?.description || '';
  document.getElementById('bookModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeBookModal() {
  document.getElementById('bookModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function saveBook() {
  const formMsg = document.getElementById('bookFormMsg');
  const statusMsg = document.getElementById('booksStatusMsg');
  const saveBtn = document.getElementById('saveBookBtn');
  const saveLabel = document.getElementById('saveBookLabel');
  const saveSpinner = document.getElementById('saveBookSpinner');

  try {
    showMsg(formMsg, '');
    showMsg(statusMsg, '');

    const title = document.getElementById('fTitle').value.trim();
    const author = document.getElementById('fAuthor').value.trim();
    const category = document.getElementById('fCategory').value.trim();
    const priceValue = document.getElementById('fPrice').value.trim();
    const stockValue = document.getElementById('fStock').value.trim();
    const yearValue = document.getElementById('fYear').value.trim();

    if (!title) throw new Error('Title is required');
    if (!author) throw new Error('Author is required');
    if (!category) throw new Error('Category is required');
    if (!priceValue) throw new Error('Price is required');
    if (isNaN(Number(priceValue)) || Number(priceValue) < 0) throw new Error('Price must be a positive number');
    if (stockValue && (isNaN(Number(stockValue)) || Number(stockValue) < 0)) throw new Error('Stock must be a non-negative number');
    if (yearValue && (isNaN(Number(yearValue)) || Number(yearValue) < 1900 || Number(yearValue) > 3000)) {
      throw new Error('Year must be between 1900 and 3000');
    }

    const payload = {
      title,
      author,
      category,
      price: Number(priceValue),
      stock_quantity: stockValue ? Number(stockValue) : 0,
      isbn: document.getElementById('fIsbn').value.trim() || undefined,
      publisher: document.getElementById('fPublisher').value.trim() || undefined,
      year: yearValue ? Number(yearValue) : undefined,
      description: document.getElementById('fDescription').value.trim() || undefined,
    };

    Object.keys(payload).forEach((key) => {
      if (payload[key] === undefined) delete payload[key];
    });

    saveBtn.disabled = true;
    saveLabel.textContent = state.editingBookId ? 'Saving...' : 'Adding...';
    saveSpinner.classList.remove('hidden');

    try {
      if (state.editingBookId) {
        await BooksAPI.update(state.editingBookId, payload);
      } else {
        await BooksAPI.create(payload);
      }
      await refreshBooks();
      closeBookModal();
      showMsg(statusMsg, state.editingBookId ? 'Book updated successfully!' : 'Book added successfully!', 'ok');
    } catch (apiError) {
      if (apiError.data && apiError.data.errors) {
        const errorMessages = apiError.data.errors.map((err) => `${err.path}: ${err.msg}`).join('\n');
        throw new Error(errorMessages || apiError.message);
      }
      throw apiError;
    }
  } catch (error) {
    showMsg(formMsg, error.message || 'Failed to save book', 'error');
  } finally {
    saveBtn.disabled = false;
    saveLabel.textContent = state.editingBookId ? 'Save Changes' : 'Add Book';
    saveSpinner.classList.add('hidden');
  }
}

function openDeleteModal(book) {
  state.deletingBookId = book._id;
  document.getElementById('deleteBookTitle').textContent = `"${book.title}"`;
  document.getElementById('deleteModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeDeleteModal() {
  document.getElementById('deleteModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function deleteBook() {
  try {
    await BooksAPI.delete(state.deletingBookId);
    closeDeleteModal();
    await refreshAll();
    showMsg('booksStatusMsg', 'Book deleted successfully!', 'ok');
  } catch (error) {
    console.error('Error deleting book:', error);
    showMsg('booksStatusMsg', error.message || 'Failed to delete book', 'error');
  }
}

function openOrderModal(order) {
  state.viewingOrderId = order._id;
  document.getElementById('orderModalBody').innerHTML = `
    <div class="order-info-grid">
      <div class="order-info-item"><label>Order ID</label><span>${esc(order._id)}</span></div>
      <div class="order-info-item"><label>Status</label><span>${esc(order.status)}</span></div>
      <div class="order-info-item"><label>Student</label><span>${esc(order.user_email || '-')}</span></div>
      <div class="order-info-item"><label>Total</label><span>${formatMoney(order.total || order.total_amount)}</span></div>
    </div>
    <div style="display:grid;gap:10px;">
      ${(order.items || []).map((item) => `<div class="order-item-row"><span>${esc(item.title || item.book_id?.title || 'Book')}</span><span>x ${item.quantity}</span><span>${formatMoney(item.price || item.price_at_purchase)}</span></div>`).join('')}
    </div>`;
  document.getElementById('markCompletedBtn').style.display = order.status === 'completed' ? 'none' : '';
  document.getElementById('orderModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeOrderModal() {
  document.getElementById('orderModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function markOrderCompleted() {
  if (!state.viewingOrderId) return;
  await OrdersAPI.updateStatus(state.viewingOrderId, 'completed');
  closeOrderModal();
  await refreshAll();
}

function bindEvents() {
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panelBooks').style.display = tab.dataset.tab === 'books' ? '' : 'none';
      document.getElementById('panelOrders').style.display = tab.dataset.tab === 'orders' ? '' : 'none';
    });
  });
  document.getElementById('addBookBtn').addEventListener('click', () => openBookModal());
  document.getElementById('saveBookBtn').addEventListener('click', saveBook);
  document.getElementById('closeBookModal').addEventListener('click', closeBookModal);
  document.getElementById('cancelBookModal').addEventListener('click', closeBookModal);
  document.getElementById('confirmDeleteBtn').addEventListener('click', deleteBook);
  document.querySelectorAll('.del-close').forEach((btn) => btn.addEventListener('click', closeDeleteModal));
  document.getElementById('closeOrderModal').addEventListener('click', closeOrderModal);
  document.getElementById('closeOrderModalBtn').addEventListener('click', closeOrderModal);
  document.getElementById('markCompletedBtn').addEventListener('click', markOrderCompleted);
  document.getElementById('bookSearch').addEventListener('input', renderBooks);
  document.getElementById('bookCategoryFilter').addEventListener('change', renderBooks);
  document.getElementById('bookStockFilter').addEventListener('change', renderBooks);
  document.getElementById('orderSearch').addEventListener('input', renderOrders);
  document.getElementById('orderStatusFilter').addEventListener('change', renderOrders);
  document.getElementById('refreshOrdersBtn').addEventListener('click', refreshAll);
}

async function init() {
  bindEvents();
  await refreshAll();
  stopRealtime = startPolling(refreshAll, 12000);
}

init().catch((error) => {
  showMsg('booksStatusMsg', error.message || 'Unable to load bookstore admin data.', 'error');
});
