const $ = (id) => document.getElementById(id);

let dashboardState = {
  user: null,
  progress: [],
  orders: [],
  announcements: [],
};
let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSafeNextTarget() {
  const next = new URLSearchParams(window.location.search).get('next') || '';
  const trimmed = String(next).trim();
  if (!trimmed) return '';
  if (trimmed.includes('://')) return '';
  if (trimmed.startsWith('//')) return '';
  if (trimmed.startsWith('\\')) return '';
  if (trimmed.startsWith('/')) return '';
  if (trimmed.includes('..')) return '';
  if (!/^[a-z0-9-]+\.html([?#].*)?$/i.test(trimmed)) return '';
  return trimmed;
}

async function handleLogin(event) {
  event.preventDefault();
  const email = $('loginEmail').value.trim();
  const password = $('loginPassword').value;
  showMsg('loginError', '');

  if (!email || !password) {
    showMsg('loginError', 'Please fill in all fields.', 'error');
    return;
  }

  $('loginBtn').disabled = true;
  $('loginBtnLabel').textContent = 'Logging in...';
  $('loginSpinner').classList.remove('hidden');

  try {
    const response = await AuthAPI.login({ email, password });
    Auth.setSession(response.token, response.user);
    const nextTarget = getSafeNextTarget();
    if (nextTarget) {
      window.location.href = `./${nextTarget}`;
      return;
    }
    await loadDashboard();
    showDashboard();
  } catch (error) {
    showMsg('loginError', error.message || 'Login failed.', 'error');
  } finally {
    $('loginBtn').disabled = false;
    $('loginBtnLabel').textContent = 'Login to Portal';
    $('loginSpinner').classList.add('hidden');
  }
}

function logout() {
  Auth.clearSession();
  dashboardState = { user: null, progress: [], orders: [], announcements: [] };
  $('dashScreen').style.display = 'none';
  $('loginScreen').style.display = '';
  $('navUser').style.display = 'none';
}

async function loadDashboard() {
  const [dashboardResponse, announcementsResponse] = await Promise.all([
    UsersAPI.dashboard(),
    AnnouncementsAPI.list(),
  ]);
  dashboardState.user = dashboardResponse.data.user;
  dashboardState.progress = dashboardResponse.data.progress || [];
  dashboardState.orders = dashboardResponse.data.orders || [];
  dashboardState.announcements = announcementsResponse.data || [];
}

function renderProfile() {
  const user = dashboardState.user;
  const initial = String(user.name || user.username || 'S').charAt(0).toUpperCase();
  $('avatarLetter').textContent = initial;
  $('modalAvatarLetter').textContent = initial;
  $('profileName').textContent = user.name || user.username || 'Student';
  $('profileEmail').textContent = user.email || '-';
  $('profileStudentId').textContent = user.studentId || 'Not set';
  $('profileProgram').textContent = user.program || 'Not set';
  $('profileYear').textContent = user.year || '-';
  $('profileBadges').innerHTML = `
    <span class="badge badge-primary">${esc(user.program || 'Enrolled')}</span>
    <span class="badge badge-success">${esc(user.status || 'active')}</span>
    ${user.standing ? `<span class="badge badge-purple">${esc(user.standing)}</span>` : ''}`;

  $('editName').value = user.name || '';
  $('editStudentId').value = user.studentId || '';
  $('editEmail').value = user.email || '';
  $('editProgram').value = user.program || '';
  $('editYear').value = String(user.year || 1);
  $('editBio').value = user.bio || '';
}

function renderStats() {
  $('statCourses').textContent = dashboardState.progress.length;
  $('statCompleted').textContent = dashboardState.progress.filter((item) => Number(item.progress_percentage) >= 100).length;
  $('statSaved').textContent = (dashboardState.user.saved_resources || []).length;
  $('statOrders').textContent = dashboardState.orders.length;
}

function renderProgress() {
  const inProgress = dashboardState.progress.filter((item) => Number(item.progress_percentage) < 100);
  const completed = dashboardState.progress.filter((item) => Number(item.progress_percentage) >= 100);
  renderProgressList('progressInProgress', inProgress);
  renderProgressList('progressCompleted', completed);
}

function renderProgressList(targetId, items) {
  const target = $(targetId);
  if (!items.length) {
    target.innerHTML = '<div class="dash-empty"><p>No courses here yet.</p></div>';
    return;
  }

  target.innerHTML = '';
  items.forEach((item) => {
    const course = item.course_id || {};
    const pct = Number(item.progress_percentage || 0);
    const modulesDone = Number(item.modules_completed || 0);
    const modulesTotal = Number(item.total_modules || 0);
    const el = document.createElement('div');
    el.className = 'course-progress-item';
    el.innerHTML = `
      <div class="course-progress-top">
        <span class="course-progress-name">${esc(course.module_title || course.title || 'Course')}</span>
        <span class="course-progress-code">${esc(course.course_code || course.subject || '')}</span>
      </div>
      <div class="progress-bar"><div class="progress-fill blue" style="width:${pct}%"></div></div>
      <div class="course-progress-meta">
        <span>${modulesDone} / ${modulesTotal} modules</span>
        <span class="progress-pct">${pct}%</span>
      </div>`;
    target.append(el);
  });
}

function renderResources() {
  const resources = dashboardState.user.saved_resources || [];
  const panels = {
    resAll: resources,
    resNotes: resources.filter((item) => item.resource_type === 'lecture_note'),
    resVideos: resources.filter((item) => item.resource_type === 'video_tutorial'),
    resQuizzes: resources.filter((item) => item.resource_type === 'interactive_quiz'),
  };

  Object.entries(panels).forEach(([panelId, items]) => {
    const target = $(panelId);
    if (!items.length) {
      target.innerHTML = '<div class="dash-empty"><p>No saved resources here yet.</p></div>';
      return;
    }
    target.innerHTML = '';
    items.forEach((item) => {
      const el = document.createElement('div');
      el.className = 'resource-item';
      el.innerHTML = `
        <div class="resource-icon link">File</div>
        <div class="resource-info">
          <div class="resource-title">${esc(item.title)}</div>
          <div class="resource-meta">${esc(item.course_code || item.subject || 'General')}</div>
        </div>
        <button class="resource-remove" title="Remove" data-id="${item._id}">x</button>`;
      el.querySelector('.resource-remove').addEventListener('click', async () => {
        await CourseResourcesAPI.unsave(item._id);
        await refreshDashboard();
      });
      if (item.content_url) {
        el.addEventListener('click', (event) => {
          if (event.target.classList.contains('resource-remove')) return;
          window.open(item.content_url, '_blank', 'noopener');
        });
      }
      target.append(el);
    });
  });
}

function renderAnnouncements() {
  $('announcementsList').innerHTML = '';
  dashboardState.announcements.forEach((item) => {
    const el = document.createElement('div');
    el.className = `announcement-item ${item.type}`;
    el.innerHTML = `
      <div class="ann-title">${esc(item.title)}</div>
      <div class="ann-body">${esc(item.body)}</div>
      <div class="ann-date">${formatDate(item.published_at || item.createdAt)}</div>`;
    $('announcementsList').append(el);
  });
  $('annCount').textContent = `${dashboardState.announcements.length} new`;
}

function renderActivity() {
  const container = $('activityFeed');
  const items = [
    ...dashboardState.orders.slice(0, 3).map((order) => ({
      icon: 'Order',
      color: 'pink',
      text: `Book order ${order._id} is ${order.status}`,
      time: formatDate(order.created_at || order.createdAt),
    })),
    ...dashboardState.progress.slice(0, 3).map((item) => ({
      icon: 'Course',
      color: 'blue',
      text: `${item.course_id?.module_title || 'Course'} progress is ${item.progress_percentage}%`,
      time: formatDate(item.updatedAt),
    })),
  ];

  if (!items.length) {
    container.innerHTML = '<div class="dash-empty"><p>No recent activity yet.</p></div>';
    return;
  }

  container.innerHTML = '';
  items.slice(0, 6).forEach((item) => {
    const el = document.createElement('div');
    el.className = 'activity-item';
    el.innerHTML = `
      <div class="activity-dot ${item.color}">${item.icon}</div>
      <div class="activity-content">
        <div class="activity-text">${esc(item.text)}</div>
        <div class="activity-time">${esc(item.time)}</div>
      </div>`;
    container.append(el);
  });
}

function renderGPA() {
  const user = dashboardState.user;
  const gpa = Number(user.gpa || 0);
  $('gpaValue').textContent = gpa.toFixed(2);
  $('creditsEarned').textContent = user.creditsEarned || 0;
  $('creditsRequired').textContent = user.creditsRequired || 0;
  $('expectedGrad').textContent = user.expectedGrad || '-';
  $('standingBadge').textContent = user.standing || 'Good Standing';
  $('gpaArc').style.strokeDashoffset = 226 - (gpa / 4) * 226;
}

function showDashboard() {
  $('loginScreen').style.display = 'none';
  $('dashScreen').style.display = '';
  $('navUser').style.display = '';
  renderProfile();
  renderStats();
  renderProgress();
  renderResources();
  renderAnnouncements();
  renderActivity();
  renderGPA();
}

async function refreshDashboard() {
  if (!Auth.getToken()) return;
  try {
    await loadDashboard();
    showDashboard();
  } catch {
    logout();
  }
}

async function saveProfile() {
  try {
    await UsersAPI.updateMe({
      name: $('editName').value.trim(),
      studentId: $('editStudentId').value.trim(),
      email: $('editEmail').value.trim(),
      program: $('editProgram').value.trim(),
      year: Number($('editYear').value),
      bio: $('editBio').value.trim(),
    });
    await refreshDashboard();
    closeModal('editProfileModal');
  } catch (error) {
    showMsg('editProfileMsg', error.message || 'Unable to save profile.', 'error');
  }
}

function openModal(id) {
  $(id).style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  $(id).style.display = 'none';
  document.body.style.overflow = '';
}

function initTabs() {
  document.querySelectorAll('.dash-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const card = tab.closest('.dash-card');
      card.querySelectorAll('.dash-tab').forEach((item) => item.classList.remove('active'));
      card.querySelectorAll('.dash-tab-panel').forEach((panel) => panel.classList.remove('active'));
      tab.classList.add('active');
      $(tab.dataset.target).classList.add('active');
    });
  });
}

function bindEvents() {
  $('loginForm').addEventListener('submit', handleLogin);
  $('demoLoginBtn').addEventListener('click', () => {
    $('loginEmail').value = 'haziq@university.edu';
    $('loginPassword').value = 'password123';
    $('loginForm').dispatchEvent(new Event('submit', { cancelable: true }));
  });
  $('toggleLoginPass').addEventListener('click', () => {
    $('loginPassword').type = $('loginPassword').type === 'password' ? 'text' : 'password';
  });
  $('forgotLink').addEventListener('click', (event) => event.preventDefault());
  $('logoutBtn').addEventListener('click', logout);
  $('navLogoutBtn').addEventListener('click', logout);
  $('editProfileBtn').addEventListener('click', () => openModal('editProfileModal'));
  $('profileAvatar').addEventListener('click', () => openModal('editProfileModal'));
  $('closeEditModal').addEventListener('click', () => closeModal('editProfileModal'));
  $('cancelEditModal').addEventListener('click', () => closeModal('editProfileModal'));
  $('saveProfileBtn').addEventListener('click', saveProfile);
  $('addResourceBtn').style.display = 'none';
}

async function init() {
  bindEvents();
  initTabs();

  const reason = new URLSearchParams(window.location.search).get('reason') || '';
  if (reason === 'role') logout();
  if (reason === 'login') showMsg('loginError', 'Please log in to continue.', 'error');
  if (reason === 'role') showMsg('loginError', 'Admin or moderator access required. Log in with the correct account.', 'error');

  if (Auth.getToken()) {
    await refreshDashboard();
    stopRealtime = startPolling(refreshDashboard, 15000);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
