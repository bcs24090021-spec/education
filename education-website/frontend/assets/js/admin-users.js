let users = [];
let selectedUser = null;
let stopRealtime = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function avatarLetter(name) {
  return String(name || '?').charAt(0).toUpperCase();
}

function fmtDate(value) {
  return value ? new Date(value).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
}

function timeAgo(value) {
  if (!value) return '-';
  const diff = Date.now() - new Date(value).getTime();
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'just now';
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  return `${Math.floor(diff / day)}d ago`;
}

async function refreshUsers() {
  const response = await UsersAPI.list();
  users = response.data || [];
  render();
}

function filteredUsers() {
  const kw = (document.getElementById('userSearch').value || '').trim().toLowerCase();
  const role = document.getElementById('roleFilter').value;
  const status = document.getElementById('statusFilter').value;
  const sort = document.getElementById('sortSelect').value;

  let list = users.filter((user) => {
    return (
      (!kw ||
        String(user.name || '').toLowerCase().includes(kw) ||
        String(user.email || '').toLowerCase().includes(kw) ||
        String(user.studentId || '').toLowerCase().includes(kw)) &&
      (!role || user.role === role) &&
      (!status || user.status === status)
    );
  });

  if (sort === 'name') list = [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  if (sort === 'lastLogin') list = [...list].sort((a, b) => new Date(b.lastLogin || 0) - new Date(a.lastLogin || 0));
  if (sort === 'newest') list = [...list].sort((a, b) => new Date(b.registeredAt || 0) - new Date(a.registeredAt || 0));
  return list;
}

function renderStats() {
  document.getElementById('sTotal').textContent = users.length;
  document.getElementById('sActive').textContent = users.filter((user) => user.status === 'active').length;
  document.getElementById('sSuspended').textContent = users.filter((user) => user.status === 'suspended').length;
  document.getElementById('sAdmins').textContent = users.filter((user) => user.role === 'admin').length;
}

function render() {
  renderStats();
  const list = filteredUsers();
  const tbody = document.getElementById('usersTableBody');
  const empty = document.getElementById('emptyUsersMsg');
  tbody.innerHTML = '';
  empty.style.display = list.length ? 'none' : 'block';
  document.querySelector('.table-wrap').style.display = list.length ? '' : 'none';

  list.forEach((user) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="user-cell">
          <div class="user-avatar">${avatarLetter(user.name)}</div>
          <div class="user-cell-info">
            <strong>${esc(user.name || user.username)}</strong>
            <span>${esc(user.email)}</span>
          </div>
        </div>
      </td>
      <td><span style="font-family:monospace;font-size:0.85rem;">${esc(user.studentId || '-')}</span></td>
      <td>${esc(user.program || '-')}</td>
      <td><span class="role-pill ${esc(user.role)}">${esc(user.role)}</span></td>
      <td><span class="status-pill ${esc(user.status)}">${esc(user.status)}</span></td>
      <td style="font-size:0.82rem;color:var(--text-muted);">${fmtDate(user.registeredAt)}</td>
      <td style="font-size:0.82rem;color:var(--text-muted);">${timeAgo(user.lastLogin)}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-outline btn-icon view-btn" data-id="${user._id}">View</button>
          <button class="btn btn-outline btn-icon edit-btn" data-id="${user._id}">Edit</button>
          <button class="btn btn-danger btn-icon del-btn" data-id="${user._id}">Delete</button>
        </div>
      </td>`;
    tr.querySelector('.view-btn').addEventListener('click', () => openView(user._id));
    tr.querySelector('.edit-btn').addEventListener('click', () => openEdit(user._id));
    tr.querySelector('.del-btn').addEventListener('click', () => openDelete(user._id));
    tbody.append(tr);
  });
}

async function openView(id) {
  const response = await UsersAPI.get(id);
  const { user, progress, orders } = response.data;
  selectedUser = user;
  document.getElementById('viewAvatar').textContent = avatarLetter(user.name);
  document.getElementById('viewName').textContent = user.name || user.username || '-';
  document.getElementById('viewEmail').textContent = user.email || '-';
  document.getElementById('viewBadges').innerHTML = `
    <span class="role-pill ${esc(user.role)}">${esc(user.role)}</span>
    <span class="status-pill ${esc(user.status)}">${esc(user.status)}</span>`;
  document.getElementById('viewStudentId').textContent = user.studentId || '-';
  document.getElementById('viewProgram').textContent = user.program || '-';
  document.getElementById('viewYear').textContent = user.year ? `Year ${user.year}` : '-';
  document.getElementById('viewGpa').textContent = user.gpa ? Number(user.gpa).toFixed(2) : '-';
  document.getElementById('viewCredits').textContent = user.creditsEarned || 0;
  document.getElementById('viewGrad').textContent = user.expectedGrad || '-';
  document.getElementById('viewRegistered').textContent = fmtDate(user.registeredAt);
  document.getElementById('viewLastLogin').textContent = timeAgo(user.lastLogin);
  document.getElementById('viewProgress').innerHTML = (progress || [])
    .slice(0, 4)
    .map((item) => `
      <div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:4px;">
          <span>${esc(item.course_id?.module_title || item.course_id?.title || 'Course')}</span>
          <span style="color:var(--text-muted);">${Number(item.progress_percentage || 0)}%</span>
        </div>
        <div class="progress-mini"><div class="progress-mini-fill" style="width:${Number(item.progress_percentage || 0)}%;"></div></div>
      </div>`)
    .join('') || '<p class="muted" style="font-size:0.85rem;">No progress data.</p>';
  document.getElementById('viewActivity').innerHTML = (orders || [])
    .slice(0, 4)
    .map((order) => `<div class="activity-mini-item"><span>Order</span><span>${esc(order._id)} - ${esc(order.status)}</span></div>`)
    .join('') || '<p style="font-size:0.82rem;color:var(--text-muted);">No recent activity yet.</p>';
  document.getElementById('viewUserModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function openEdit(id) {
  const user = users.find((item) => item._id === id);
  if (!user) return;
  selectedUser = user;
  document.getElementById('editUserTitle').textContent = `Edit ${user.name || user.email}`;
  document.getElementById('euName').value = user.name || '';
  document.getElementById('euEmail').value = user.email || '';
  document.getElementById('euStudentId').value = user.studentId || '';
  document.getElementById('euProgram').value = user.program || '';
  document.getElementById('euYear').value = String(user.year || 1);
  document.getElementById('euRole').value = user.role || 'student';
  document.getElementById('euStatus').value = user.status || 'active';
  document.getElementById('euGpa').value = user.gpa || '';
  document.getElementById('euBio').value = user.bio || '';
  document.getElementById('editUserModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function openDelete(id) {
  selectedUser = users.find((item) => item._id === id) || null;
  document.getElementById('delUserName').textContent = `"${selectedUser?.name || selectedUser?.email || 'this user'}"`;
  document.getElementById('delUserModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).style.display = 'none';
  document.body.style.overflow = '';
}

async function saveEdit() {
  if (!selectedUser) return;
  try {
    await UsersAPI.update(selectedUser._id, {
      name: document.getElementById('euName').value.trim(),
      email: document.getElementById('euEmail').value.trim(),
      studentId: document.getElementById('euStudentId').value.trim(),
      program: document.getElementById('euProgram').value.trim(),
      year: Number(document.getElementById('euYear').value),
      role: document.getElementById('euRole').value,
      status: document.getElementById('euStatus').value,
      gpa: Number(document.getElementById('euGpa').value || 0),
      bio: document.getElementById('euBio').value.trim(),
    });
    closeModal('editUserModal');
    await refreshUsers();
    showMsg('usersMsg', 'User updated successfully.', 'ok');
  } catch (error) {
    showMsg('editUserMsg', error.message || 'Unable to update user.', 'error');
  }
}

async function deleteUser() {
  if (!selectedUser) return;
  await UsersAPI.delete(selectedUser._id);
  closeModal('delUserModal');
  await refreshUsers();
  showMsg('usersMsg', 'User removed.', 'ok');
}

async function toggleStatusFromView() {
  if (!selectedUser) return;
  const nextStatus = selectedUser.status === 'suspended' ? 'active' : 'suspended';
  await UsersAPI.update(selectedUser._id, { status: nextStatus });
  closeModal('viewUserModal');
  await refreshUsers();
}

function bindEvents() {
  document.getElementById('userSearch').addEventListener('input', render);
  document.getElementById('roleFilter').addEventListener('change', render);
  document.getElementById('statusFilter').addEventListener('change', render);
  document.getElementById('sortSelect').addEventListener('change', render);
  document.getElementById('viewSuspendBtn').addEventListener('click', toggleStatusFromView);
  document.getElementById('viewEditBtn').addEventListener('click', () => {
    closeModal('viewUserModal');
    openEdit(selectedUser?._id);
  });
  document.getElementById('saveEditUserBtn').addEventListener('click', saveEdit);
  document.getElementById('confirmDelUserBtn').addEventListener('click', deleteUser);
  ['viewUserModal', 'editUserModal', 'delUserModal'].forEach((id) => {
    document.getElementById(id).addEventListener('click', (event) => {
      if (event.target.id === id) closeModal(id);
    });
  });
  document.getElementById('closeViewModal').addEventListener('click', () => closeModal('viewUserModal'));
  document.getElementById('cancelViewModal').addEventListener('click', () => closeModal('viewUserModal'));
  document.getElementById('closeEditUserModal').addEventListener('click', () => closeModal('editUserModal'));
  document.getElementById('cancelEditUserModal').addEventListener('click', () => closeModal('editUserModal'));
  document.querySelectorAll('.del-close').forEach((btn) => btn.addEventListener('click', () => closeModal('delUserModal')));
  document.getElementById('addDemoUserBtn').style.display = 'none';
}

async function init() {
  bindEvents();
  await refreshUsers();
  stopRealtime = startPolling(refreshUsers, 15000);
  window.addEventListener('beforeunload', () => stopRealtime && stopRealtime());
}

init().catch((error) => {
  showMsg('usersMsg', error.message || 'Unable to load users.', 'error');
});
