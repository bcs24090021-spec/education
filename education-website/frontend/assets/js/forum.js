let posts = [];
let activeTag = '';
let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime();
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'just now';
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  return `${Math.floor(diff / day)}d ago`;
}

function getCurrentUser() {
  return Auth.getUser();
}

async function refreshPosts() {
  const response = await ForumAPI.list('approved');
  posts = response.data || [];
  render();
}

function filteredPosts() {
  const kw = (document.getElementById('searchInput').value || '').trim().toLowerCase();
  const sort = document.getElementById('sortSelect').value;
  let list = posts.filter((post) => {
    return (
      (!kw ||
        String(post.title || '').toLowerCase().includes(kw) ||
        String(post.content || '').toLowerCase().includes(kw) ||
        String((post.tags || []).join(' ')).toLowerCase().includes(kw)) &&
      (!activeTag || (post.tags || []).includes(activeTag))
    );
  });

  if (sort === 'popular') list = [...list].sort((a, b) => (b.replies?.length || 0) - (a.replies?.length || 0));
  if (sort === 'liked') list = [...list].sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
  if (sort === 'latest') list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return list;
}

function renderTagFilter() {
  const tags = [...new Set(posts.flatMap((post) => post.tags || []))];
  const target = document.getElementById('tagFilter');
  target.innerHTML = '';
  const all = document.createElement('button');
  all.className = `tag-btn${!activeTag ? ' active' : ''}`;
  all.textContent = 'All';
  all.addEventListener('click', () => {
    activeTag = '';
    render();
  });
  target.append(all);
  tags.forEach((tag) => {
    const btn = document.createElement('button');
    btn.className = `tag-btn${activeTag === tag ? ' active' : ''}`;
    btn.textContent = tag;
    btn.addEventListener('click', () => {
      activeTag = tag;
      render();
    });
    target.append(btn);
  });
}

function renderUserBox() {
  const user = getCurrentUser();
  const box = document.getElementById('userBoxContent');
  const avatar = document.getElementById('bannerAvatar');
  avatar.textContent = user ? String(user.name || user.username || '?').charAt(0).toUpperCase() : '?';
  if (!user) {
    box.innerHTML = `<div class="guest-cta"><p style="margin:0 0 10px;">You're browsing as a guest.</p><a href="./portal.html" class="btn btn-primary" style="width:100%;display:block;text-align:center;">Login to Post</a></div>`;
    return;
  }
  box.innerHTML = `
    <div class="user-info-box">
      <div class="avatar-sm" style="width:40px;height:40px;font-size:1rem;">${esc(avatar.textContent)}</div>
      <div>
        <div style="font-weight:700;font-size:0.95rem;">${esc(user.name || user.username)}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);">${esc(user.email)}</div>
      </div>
    </div>`;
}

function renderStats() {
  document.getElementById('statPosts').textContent = posts.length;
  document.getElementById('statToday').textContent = posts.filter((post) => Date.now() - new Date(post.createdAt).getTime() < 86400000).length;
  document.getElementById('statMembers').textContent = new Set(posts.map((post) => post.user_id?._id).filter(Boolean)).size;
}

function renderTrending() {
  const target = document.getElementById('trendingList');
  const tags = [...new Set(posts.flatMap((post) => post.tags || []))].slice(0, 5);
  if (!tags.length) {
    target.innerHTML = '<p class="muted" style="font-size:0.85rem;">No trending topics yet.</p>';
    return;
  }
  target.innerHTML = '';
  tags.forEach((tag) => {
    const item = document.createElement('div');
    item.className = 'trend-item';
    item.innerHTML = `<span style="font-weight:600;">#${esc(tag)}</span>`;
    item.addEventListener('click', () => {
      activeTag = tag;
      render();
    });
    target.append(item);
  });
}

function buildReplies(post) {
  return (post.replies || [])
    .map(
      (reply) => `
      <div class="reply-item">
        <div class="avatar-sm" style="flex-shrink:0;margin-top:2px;">${esc(String(reply.author_name || '?').charAt(0).toUpperCase())}</div>
        <div class="reply-body">
          <div class="reply-author">${esc(reply.author_name)} <span style="font-weight:400;color:var(--text-muted);">- ${timeAgo(reply.createdAt)}</span></div>
          <div class="reply-text">${esc(reply.text)}</div>
        </div>
      </div>`
    )
    .join('');
}

function renderPosts() {
  const list = filteredPosts();
  const target = document.getElementById('postList');
  const empty = document.getElementById('emptyMsg');
  target.innerHTML = '';
  empty.style.display = list.length ? 'none' : 'block';

  list.forEach((post) => {
    const liked = (post.likes || []).some((id) => id === getCurrentUser()?._id);
    const card = document.createElement('article');
    card.className = 'post-card fade-in';
    card.innerHTML = `
      <div class="post-header">
        <div style="flex:1;min-width:0;">
          <div class="post-title">${esc(post.title)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            ${(post.tags || []).map((tag) => `<span class="pill">${esc(tag)}</span>`).join('')}
            <span class="pill">${esc(post.category || 'Discussion')}</span>
          </div>
        </div>
      </div>
      <p class="post-body">${esc(post.content)}</p>
      <div class="post-footer">
        <div class="post-meta">
          <div class="avatar-sm">${esc(String(post.user_id?.username || post.user_id?.name || '?').charAt(0).toUpperCase())}</div>
          <span><strong>${esc(post.user_id?.username || post.user_id?.name || 'Unknown')}</strong> - ${timeAgo(post.createdAt)}</span>
        </div>
        <div class="post-actions">
          <button class="action-btn like-btn ${liked ? 'liked' : ''}">${post.likes?.length || 0} likes</button>
          <button class="action-btn">${post.replies?.length || 0} replies</button>
        </div>
      </div>
      <div class="replies-section open">
        <div class="replies-list">${buildReplies(post)}</div>
        <div class="reply-input-row">
          <input type="text" class="reply-input" placeholder="${getCurrentUser() ? 'Write a reply...' : 'Login to reply'}" ${getCurrentUser() ? '' : 'disabled'} />
          <button class="btn btn-primary reply-submit" ${getCurrentUser() ? '' : 'disabled'}>Reply</button>
        </div>
      </div>`;
    card.querySelector('.like-btn').addEventListener('click', async () => {
      if (!Auth.getToken()) return;
      await ForumAPI.toggleLike(post._id);
      await refreshPosts();
    });
    card.querySelector('.reply-submit').addEventListener('click', async () => {
      const input = card.querySelector('.reply-input');
      if (!input.value.trim()) return;
      await ForumAPI.reply(post._id, input.value.trim());
      input.value = '';
      await refreshPosts();
    });
    target.append(card);
  });
}

async function submitPost() {
  const title = document.getElementById('postTitle').value.trim();
  const content = document.getElementById('postBody').value.trim();
  const tag = document.getElementById('postTag').value.trim();
  const category = document.getElementById('postCategory').value;
  if (!title || !content) {
    showMsg('postModalMsg', 'Title and body are required.', 'error');
    return;
  }
  try {
    await ForumAPI.create({
      title,
      content,
      category,
      tags: tag ? [tag] : [],
      status: 'pending',
    });
    document.getElementById('postTitle').value = '';
    document.getElementById('postBody').value = '';
    document.getElementById('postTag').value = '';
    document.getElementById('postModal').style.display = 'none';
    document.body.style.overflow = '';
    showMsg('postModalMsg', '');
    await refreshPosts();
  } catch (error) {
    showMsg('postModalMsg', error.message || 'Unable to create post.', 'error');
  }
}

function render() {
  renderUserBox();
  renderTagFilter();
  renderStats();
  renderTrending();
  renderPosts();
}

function bindEvents() {
  document.getElementById('newDiscBtn').addEventListener('click', () => {
    document.getElementById('postModal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  });
  document.getElementById('openModalBtn').addEventListener('click', () => {
    document.getElementById('postModal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  });
  document.getElementById('closeModal').addEventListener('click', () => {
    document.getElementById('postModal').style.display = 'none';
    document.body.style.overflow = '';
  });
  document.getElementById('cancelModal').addEventListener('click', () => {
    document.getElementById('postModal').style.display = 'none';
    document.body.style.overflow = '';
  });
  document.getElementById('submitPost').addEventListener('click', submitPost);
  document.getElementById('searchInput').addEventListener('input', render);
  document.getElementById('sortSelect').addEventListener('change', render);
}

async function init() {
  bindEvents();
  await refreshPosts();
  stopRealtime = startPolling(refreshPosts, 12000);
}

init().catch((error) => {
  document.getElementById('emptyMsg').style.display = 'block';
  document.getElementById('emptyMsg').textContent = error.message || 'Unable to load forum posts.';
});
