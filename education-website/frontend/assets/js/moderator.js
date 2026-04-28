let posts = [];
let activeFilter = 'all';
let selectedIds = new Set();
let currentPostId = null;
let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function refreshPosts() {
  const response = await ForumAPI.list();
  posts = response.data || [];
  render();
}

function visiblePosts() {
  const kw = (document.getElementById('modSearch').value || '').trim().toLowerCase();
  const sort = document.getElementById('modSort').value;
  let list = posts.filter((post) => {
    const matchesFilter =
      activeFilter === 'all' ||
      (activeFilter === 'flagged' && post.status === 'rejected') ||
      (activeFilter === 'pinned' && post.status === 'approved') ||
      (activeFilter === 'guest' && !post.user_id);
    return (
      matchesFilter &&
      (!kw ||
        String(post.title || '').toLowerCase().includes(kw) ||
        String(post.content || '').toLowerCase().includes(kw))
    );
  });
  if (sort === 'oldest') list = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  if (sort === 'replies') list = [...list].sort((a, b) => (b.replies?.length || 0) - (a.replies?.length || 0));
  if (sort === 'author') list = [...list].sort((a, b) => String(a.user_id?.username || '').localeCompare(String(b.user_id?.username || '')));
  if (sort === 'newest') list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return list;
}

function renderStats() {
  document.getElementById('sTotalPosts').textContent = posts.length;
  document.getElementById('sFlagged').textContent = posts.filter((post) => post.status === 'rejected').length;
  document.getElementById('sPinned').textContent = posts.filter((post) => post.status === 'approved').length;
  document.getElementById('sTotalReplies').textContent = posts.reduce((sum, post) => sum + (post.replies?.length || 0), 0);
  document.getElementById('sAuthors').textContent = new Set(posts.map((post) => post.user_id?._id).filter(Boolean)).size;
}

function renderBulkBar() {
  const bulkBar = document.getElementById('bulkBar');
  document.getElementById('bulkCount').textContent = `${selectedIds.size} selected`;
  bulkBar.style.display = selectedIds.size ? 'flex' : 'none';
}

function render() {
  renderStats();
  renderBulkBar();
  const target = document.getElementById('modPostList');
  const list = visiblePosts();
  target.innerHTML = '';
  if (!list.length) {
    target.innerHTML = '<div class="empty-mod"><p style="font-size:1.1rem;">No posts found.</p></div>';
    return;
  }
  list.forEach((post) => {
    const card = document.createElement('div');
    card.className = 'mod-post-card fade-in';
    card.innerHTML = `
      <div class="mod-post-header">
        <div style="display:flex;align-items:flex-start;gap:10px;flex:1;min-width:0;">
          <input type="checkbox" class="post-checkbox" ${selectedIds.has(post._id) ? 'checked' : ''}/>
          <div style="min-width:0;flex:1;">
            <div class="mod-post-title">${esc(post.title)}</div>
            <div class="mod-post-meta">
              <strong>${esc(post.user_id?.username || post.user_id?.name || 'Unknown')}</strong>
              <span>${esc(post.status)}</span>
              <span>${post.replies?.length || 0} replies</span>
              <span>${post.likes?.length || 0} likes</span>
            </div>
          </div>
        </div>
        <div class="mod-post-actions">
          <button class="btn btn-outline btn-icon approve-btn">Approve</button>
          <button class="btn btn-warn btn-icon reject-btn">Reject</button>
          <button class="btn btn-outline btn-icon edit-btn">Edit</button>
          <button class="btn btn-danger btn-icon del-btn">Delete</button>
        </div>
      </div>
      <p class="mod-post-body">${esc(post.content)}</p>`;
    card.querySelector('.post-checkbox').addEventListener('change', (event) => {
      if (event.target.checked) selectedIds.add(post._id);
      else selectedIds.delete(post._id);
      renderBulkBar();
    });
    card.querySelector('.approve-btn').addEventListener('click', async () => {
      await ForumAPI.moderate(post._id, 'approved');
      await refreshPosts();
    });
    card.querySelector('.reject-btn').addEventListener('click', async () => {
      await ForumAPI.moderate(post._id, 'rejected');
      await refreshPosts();
    });
    card.querySelector('.edit-btn').addEventListener('click', () => openEdit(post));
    card.querySelector('.del-btn').addEventListener('click', () => openDelete(post._id, post.title));
    target.append(card);
  });
}

function openEdit(post) {
  currentPostId = post._id;
  document.getElementById('editTitle').value = post.title || '';
  document.getElementById('editBody').value = post.content || '';
  document.getElementById('editTag').value = (post.tags || [])[0] || '';
  document.getElementById('editCategory').value = post.category || 'Discussion';
  document.getElementById('editModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeEdit() {
  document.getElementById('editModal').style.display = 'none';
  document.body.style.overflow = '';
}

function openDelete(id, title) {
  currentPostId = id;
  document.getElementById('delPostTitle').textContent = `"${title}"`;
  document.getElementById('delModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeDelete() {
  document.getElementById('delModal').style.display = 'none';
  document.body.style.overflow = '';
}

function openCreate() {
  document.getElementById('createModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeCreate() {
  document.getElementById('createModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function saveEdit() {
  await ForumAPI.update(currentPostId, {
    title: document.getElementById('editTitle').value.trim(),
    content: document.getElementById('editBody').value.trim(),
    category: document.getElementById('editCategory').value,
    tags: document.getElementById('editTag').value.trim() ? [document.getElementById('editTag').value.trim()] : [],
  });
  closeEdit();
  await refreshPosts();
}

async function createPost() {
  await ForumAPI.create({
    title: document.getElementById('createTitle').value.trim(),
    content: document.getElementById('createBody').value.trim(),
    tags: document.getElementById('createTag').value.trim() ? [document.getElementById('createTag').value.trim()] : [],
    status: document.getElementById('createPinned').checked ? 'approved' : 'pending',
  });
  closeCreate();
  await refreshPosts();
}

async function deletePost() {
  await ForumAPI.delete(currentPostId);
  closeDelete();
  await refreshPosts();
}

async function bulkModerate(status) {
  for (const id of selectedIds) {
    await ForumAPI.moderate(id, status);
  }
  selectedIds = new Set();
  await refreshPosts();
}

function bindEvents() {
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      activeFilter = tab.dataset.filter;
      render();
    });
  });
  document.getElementById('modSearch').addEventListener('input', render);
  document.getElementById('modSort').addEventListener('change', render);
  document.getElementById('bulkDeleteBtn').addEventListener('click', () => bulkModerate('rejected'));
  document.getElementById('bulkFlagBtn').addEventListener('click', () => bulkModerate('approved'));
  document.getElementById('bulkClearSelection').addEventListener('click', () => {
    selectedIds = new Set();
    render();
  });
  document.getElementById('addPostBtn').addEventListener('click', openCreate);
  document.getElementById('submitCreateBtn').addEventListener('click', createPost);
  document.getElementById('closeCreateModal').addEventListener('click', closeCreate);
  document.getElementById('cancelCreateModal').addEventListener('click', closeCreate);
  document.getElementById('saveEditBtn').addEventListener('click', saveEdit);
  document.getElementById('closeEditModal').addEventListener('click', closeEdit);
  document.getElementById('cancelEditModal').addEventListener('click', closeEdit);
  document.getElementById('confirmDelBtn').addEventListener('click', deletePost);
  document.querySelectorAll('.del-close').forEach((btn) => btn.addEventListener('click', closeDelete));
}

async function init() {
  bindEvents();
  await refreshPosts();
  stopRealtime = startPolling(refreshPosts, 12000);
}

init().catch((error) => {
  showMsg('modMsg', error.message || 'Unable to load moderation queue.', 'error');
});
