const state = {
  books: [],
  cart: [],
  selectedMethod: 'card',
  selectedBank: '',
};

let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function currentUser() {
  return Auth.getUser();
}

function totalPrice() {
  return state.cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
}

function totalItems() {
  return state.cart.reduce((sum, item) => sum + Number(item.quantity), 0);
}

async function refreshBooks() {
  const response = await BooksAPI.list();
  state.books = response.data || [];
  renderCategories();
  renderBooks();
  renderCart();
}

function renderCategories() {
  const select = document.getElementById('categorySelect');
  const categories = [...new Set(state.books.map((book) => book.category).filter(Boolean))];
  select.innerHTML = '<option value="">All Categories</option>';
  categories.forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    select.append(option);
  });
  document.getElementById('totalBooksCount').textContent = state.books.length;
  document.getElementById('categoriesCount').textContent = categories.length;
}

function filteredBooks() {
  const kw = (document.getElementById('searchInput').value || '').trim().toLowerCase();
  const category = document.getElementById('categorySelect').value;
  return state.books.filter((book) => {
    return (
      (!kw ||
        String(book.title || '').toLowerCase().includes(kw) ||
        String(book.author || '').toLowerCase().includes(kw)) &&
      (!category || book.category === category)
    );
  });
}

function renderBooks() {
  const list = filteredBooks();
  const grid = document.getElementById('bookGrid');
  document.getElementById('bookMeta').textContent = `${list.length} results shown`;
  if (!list.length) {
    grid.innerHTML = '<div class="empty-state fade-in" style="grid-column:1/-1;"><strong>No books found.</strong></div>';
    return;
  }
  grid.innerHTML = '';
  list.forEach((book) => {
    const inCart = state.cart.some((item) => item.book_id === book._id);
    const card = document.createElement('article');
    card.className = 'panel book-card fade-in';
    card.innerHTML = `
      <div class="book-body">
        <span class="pill">${esc(book.category)}</span>
        <div class="book-price-row">
          <span class="book-price">${formatMoney(book.price)}</span>
          <span>${Number(book.stock_quantity || 0)} in stock</span>
        </div>
        <h3 class="book-title">${esc(book.title)}</h3>
        <p class="muted book-author">By ${esc(book.author)}</p>
        ${currentUser() ? `<button class="btn btn-primary book-add-btn">${inCart ? 'Added' : 'Add to cart'}</button>` : `<a href="./portal.html" class="btn btn-outline book-add-btn">Login to buy</a>`}
      </div>`;
    if (currentUser()) {
      card.querySelector('.book-add-btn').addEventListener('click', () => addToCart(book));
    }
    grid.append(card);
  });
}

function addToCart(book) {
  const existing = state.cart.find((item) => item.book_id === book._id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ book_id: book._id, title: book.title, price: book.price, quantity: 1 });
  renderBooks();
  renderCart();
}

function renderCart() {
  const list = document.getElementById('cartList');
  list.innerHTML = '';
  if (!state.cart.length) {
    list.innerHTML = '<div class="empty-state" style="padding:24px 12px;"><strong>Your cart is empty.</strong></div>';
  } else {
    state.cart.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'mini-item stack fade-in';
      row.innerHTML = `
        <div class="row">
          <span class="mini-item-title">${esc(item.title)}</span>
          <button class="btn btn-outline btn-remove">x</button>
        </div>
        <div class="row">
          <span class="mini-item-price">${formatMoney(item.price)}</span>
          <div class="qty-controls">
            <button class="btn btn-outline btn-minus">-</button>
            <span>${item.quantity}</span>
            <button class="btn btn-outline btn-plus">+</button>
          </div>
        </div>`;
      row.querySelector('.btn-remove').addEventListener('click', () => {
        state.cart = state.cart.filter((cartItem) => cartItem.book_id !== item.book_id);
        renderCart();
        renderBooks();
      });
      row.querySelector('.btn-minus').addEventListener('click', () => {
        item.quantity -= 1;
        if (item.quantity <= 0) state.cart = state.cart.filter((cartItem) => cartItem.book_id !== item.book_id);
        renderCart();
      });
      row.querySelector('.btn-plus').addEventListener('click', () => {
        item.quantity += 1;
        renderCart();
      });
      list.append(row);
    });
  }
  document.getElementById('cartItemCount').textContent = `${totalItems()} items`;
  document.getElementById('cartTotal').textContent = formatMoney(totalPrice());
  document.getElementById('cartCountStat').textContent = totalItems();
  document.getElementById('cartBadge').textContent = totalItems();
  document.getElementById('checkoutBtn').disabled = !state.cart.length;
}

function openModal() {
  document.getElementById('modalCartList').innerHTML = state.cart
    .map((item) => `<div class="modal-cart-row"><span>${esc(item.title)}</span><span>x ${item.quantity}</span><span>${formatMoney(item.price * item.quantity)}</span></div>`)
    .join('');
  document.getElementById('modalTotal').textContent = formatMoney(totalPrice());
  document.getElementById('checkoutModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('checkoutModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function submitPayment() {
  if (!state.cart.length) return;
  try {
    const response = await OrdersAPI.create({
      items: state.cart.map((item) => ({ book_id: item.book_id, quantity: item.quantity })),
    });
    document.getElementById('successOrderId').textContent = response.data._id;
    document.getElementById('successAmount').textContent = formatMoney(response.data.total || response.data.total_amount);
    document.getElementById('successMethod').textContent = 'Online payment';
    document.getElementById('successEmail').textContent = currentUser()?.email || '';
    document.getElementById('paymentStep').style.display = 'none';
    document.getElementById('successStep').style.display = '';
    state.cart = [];
    await refreshBooks();
  } catch (error) {
    showMsg('checkoutMsg', error.message || 'Checkout failed.', 'error');
  }
}

function bindEvents() {
  document.getElementById('searchInput').addEventListener('input', renderBooks);
  document.getElementById('categorySelect').addEventListener('change', renderBooks);
  document.getElementById('checkoutBtn').addEventListener('click', openModal);
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelCheckoutBtn').addEventListener('click', closeModal);
  document.getElementById('closeSuccessBtn').addEventListener('click', closeModal);
  document.getElementById('confirmPayBtn').addEventListener('click', submitPayment);
}

async function init() {
  bindEvents();
  await refreshBooks();
  stopRealtime = startPolling(refreshBooks, 12000);
}

init().catch((error) => {
  showMsg('checkoutMsg', error.message || 'Unable to load bookstore.', 'error');
});
