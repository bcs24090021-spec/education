const API_BASE = window.API_BASE_URL || 'http://localhost:5000/api';

const Auth = {
  getToken() {
    return localStorage.getItem('edu_token') || '';
  },
  getUser() {
    try {
      return JSON.parse(localStorage.getItem('edu_user') || 'null');
    } catch {
      return null;
    }
  },
  setSession(token, user) {
    localStorage.setItem('edu_token', token);
    localStorage.setItem('edu_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('edu_token');
    localStorage.removeItem('edu_user');
  },
};

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  const token = Auth.getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Invalid server response',
  }));

  if (!response.ok) {
    const error = new Error(payload.message || `HTTP ${response.status}`);
    error.status = response.status;
    error.data = payload;
    throw error;
  }

  return payload;
}

function startPolling(task, intervalMs = 15000) {
  let timer = null;
  let stopped = false;

  async function tick() {
    if (stopped) return;
    try {
      await task();
    } finally {
      if (!stopped) timer = window.setTimeout(tick, intervalMs);
    }
  }

  tick();

  return () => {
    stopped = true;
    if (timer) window.clearTimeout(timer);
  };
}

const AuthAPI = {
  register(body) {
    return apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) });
  },
  login(body) {
    return apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body) });
  },
  me() {
    return apiFetch('/auth/me');
  },
};

const UsersAPI = {
  dashboard() {
    return apiFetch('/users/me/dashboard');
  },
  updateMe(body) {
    return apiFetch('/users/me', { method: 'PATCH', body: JSON.stringify(body) });
  },
  list() {
    return apiFetch('/users');
  },
  get(id) {
    return apiFetch(`/users/${id}`);
  },
  update(id, body) {
    return apiFetch(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  delete(id) {
    return apiFetch(`/users/${id}`, { method: 'DELETE' });
  },
};

const StatsAPI = { get: () => apiFetch('/stats') };
const AnnouncementsAPI = { list: () => apiFetch('/announcements') };
const CoursesAPI = {
  list: () => apiFetch('/courses'),
  create: (body) => apiFetch('/courses', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => apiFetch(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id) => apiFetch(`/courses/${id}`, { method: 'DELETE' }),
  createContent: (id, body) => apiFetch(`/courses/${id}/content`, {
    method: 'POST',
    body: body instanceof FormData ? body : JSON.stringify(body),
  }),
  deleteContent: (courseId, contentId) => apiFetch(`/courses/${courseId}/content/${contentId}`, { method: 'DELETE' }),
};
const CourseResourcesAPI = {
  list: () => apiFetch('/course-resources'),
  save: (id) => apiFetch(`/course-resources/${id}/save`, { method: 'POST' }),
  unsave: (id) => apiFetch(`/course-resources/${id}/save`, { method: 'DELETE' }),
};
const ForumAPI = {
  list: (status = '') => apiFetch(`/forum-posts${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  create: (body) => apiFetch('/forum-posts', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => apiFetch(`/forum-posts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id) => apiFetch(`/forum-posts/${id}`, { method: 'DELETE' }),
  moderate: (id, status) => apiFetch(`/forum-posts/${id}/moderate`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  reply: (id, text) => apiFetch(`/forum-posts/${id}/replies`, { method: 'POST', body: JSON.stringify({ text }) }),
  toggleLike: (id) => apiFetch(`/forum-posts/${id}/likes/toggle`, { method: 'POST' }),
};
const BooksAPI = {
  list: () => apiFetch('/books'),
  create: (body) => apiFetch('/books', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => apiFetch(`/books/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id) => apiFetch(`/books/${id}`, { method: 'DELETE' }),
};
const OrdersAPI = {
  list: () => apiFetch('/orders'),
  create: (body) => apiFetch('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateStatus: (id, status) => apiFetch(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
const UserProgressAPI = {
  list: () => apiFetch('/user-progress'),
  update: (id, body) => apiFetch(`/user-progress/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
};

function showMsg(target, text, type = 'ok') {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  el.textContent = text;
  el.className = `message${type ? ` ${type}` : ''}`;
  el.style.display = text ? 'block' : 'none';
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-MY', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatMoney(value) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

window.API_BASE = API_BASE;
window.Auth = Auth;
window.apiFetch = apiFetch;
window.startPolling = startPolling;
window.AuthAPI = AuthAPI;
window.UsersAPI = UsersAPI;
window.StatsAPI = StatsAPI;
window.AnnouncementsAPI = AnnouncementsAPI;
window.CoursesAPI = CoursesAPI;
window.CourseResourcesAPI = CourseResourcesAPI;
window.ForumAPI = ForumAPI;
window.BooksAPI = BooksAPI;
window.OrdersAPI = OrdersAPI;
window.UserProgressAPI = UserProgressAPI;
window.showMsg = showMsg;
window.formatDate = formatDate;
window.formatMoney = formatMoney;
