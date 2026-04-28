function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SUBJECT_COLORS = {
  'Computer Science': 'rgba(99,102,241,0.2);color:#a5b4fc',
  Mathematics: 'rgba(168,85,247,0.2);color:#d8b4fe',
  Business: 'rgba(16,185,129,0.2);color:#6ee7b7',
};

let allCourses = [];
let activeSubject = '';
let stopRealtime = null;

function subjectStyle(subject) {
  return SUBJECT_COLORS[subject] || 'rgba(100,116,139,0.2);color:#94a3b8';
}

function normalizeContent(item) {
  const typeMap = {
    video_tutorial: 'video',
    lecture_note: 'note',
    interactive_quiz: 'quiz',
  };

  return {
    id: item._id,
    title: item.title,
    type: typeMap[item.resource_type] || 'note',
    week: item.week_label || '',
    duration: item.duration || '',
    url: item.content_url || '',
    questions: item.quiz_questions || [],
  };
}

async function loadCourses() {
  const response = await CoursesAPI.list();
  allCourses = (response.data || []).map((course) => ({
    ...course,
    content: (course.content || []).map(normalizeContent),
  }));
}

function buildSubjectPills() {
  const wrap = document.getElementById('subjectPills');
  const subjects = [...new Set(allCourses.map((course) => course.subject).filter(Boolean))];
  wrap.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.className = `subject-pill-btn${!activeSubject ? ' active' : ''}`;
  allBtn.textContent = 'All';
  allBtn.addEventListener('click', () => {
    activeSubject = '';
    render();
  });
  wrap.append(allBtn);

  subjects.forEach((subject) => {
    const btn = document.createElement('button');
    btn.className = `subject-pill-btn${activeSubject === subject ? ' active' : ''}`;
    btn.textContent = subject;
    btn.addEventListener('click', () => {
      activeSubject = subject;
      render();
    });
    wrap.append(btn);
  });
}

function renderRecent(filteredCourses) {
  const container = document.getElementById('recentContent');
  const items = filteredCourses
    .flatMap((course) =>
      (course.content || []).map((item) => ({
        ...item,
        courseName: course.name,
        courseCode: course.code,
        courseId: course._id,
      }))
    )
    .sort((a, b) => String(b.id).localeCompare(String(a.id)))
    .slice(0, 5);

  if (!items.length) {
    container.innerHTML = '<p class="muted" style="font-size:0.85rem;">Nothing uploaded yet.</p>';
    return;
  }

  container.innerHTML = '';
  items.forEach((item) => {
    const el = document.createElement('a');
    el.href = `./course-detail.html?id=${encodeURIComponent(item.courseId)}&content=${encodeURIComponent(item.id)}`;
    el.style.cssText = 'display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;padding:8px;border-radius:var(--radius-sm);';
    el.innerHTML = `
      <span style="font-size:1.2rem;">${item.type === 'video' ? 'Video' : item.type === 'quiz' ? 'Quiz' : 'Note'}</span>
      <div style="min-width:0;">
        <div style="font-size:0.84rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(item.title)}</div>
        <div style="font-size:0.76rem;color:var(--text-muted);">${esc(item.courseCode || item.courseName)}</div>
      </div>`;
    container.append(el);
  });
}

async function renderProgressSidebar() {
  const container = document.getElementById('progressSidebar');
  if (!Auth.getToken()) {
    container.innerHTML = '<p class="muted" style="font-size:0.88rem;"><a href="./portal.html" style="color:var(--primary);">Log in</a> to see your progress.</p>';
    return;
  }

  try {
    const response = await UserProgressAPI.list();
    const progress = response.data || [];
    if (!progress.length) {
      container.innerHTML = '<p class="muted" style="font-size:0.85rem;">No enrolled courses yet.</p>';
      return;
    }
    container.innerHTML = '';
    progress.slice(0, 4).forEach((item) => {
      const code = item.course_id?.course_code || item.course_id?.subject || 'Course';
      const pct = item.progress_percentage || 0;
      const el = document.createElement('div');
      el.className = 'progress-mini-item';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
          <strong>${esc(code)}</strong>
          <span style="color:#a5b4fc;">${pct}%</span>
        </div>
        <div class="prog-bar"><div class="prog-fill" style="width:${pct}%;"></div></div>`;
      container.append(el);
    });
  } catch {
    container.innerHTML = '<p class="muted" style="font-size:0.85rem;">Unable to load progress.</p>';
  }
}

function render() {
  const kw = (document.getElementById('courseSearch').value || '').trim().toLowerCase();
  const visibleCourses = allCourses.filter((course) => {
    return (
      (!activeSubject || course.subject === activeSubject) &&
      (!kw ||
        String(course.name).toLowerCase().includes(kw) ||
        String(course.code).toLowerCase().includes(kw) ||
        String(course.instructor || '').toLowerCase().includes(kw))
    );
  });

  document.getElementById('heroCourses').textContent = allCourses.length;
  document.getElementById('heroVideos').textContent = allCourses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.type === 'video').length, 0);
  document.getElementById('heroNotes').textContent = allCourses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.type === 'note').length, 0);
  document.getElementById('heroQuizzes').textContent = allCourses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.type === 'quiz').length, 0);

  buildSubjectPills();

  const list = document.getElementById('courseList');
  if (!visibleCourses.length) {
    list.innerHTML = '<div class="empty-state"><p style="font-size:1.1rem;">No courses found.</p><p class="muted" style="font-size:0.9rem;">Try a different search or check back later.</p></div>';
    return;
  }

  list.innerHTML = '';
  visibleCourses.forEach((course) => {
    const content = course.content || [];
    const videos = content.filter((item) => item.type === 'video').length;
    const notes = content.filter((item) => item.type === 'note').length;
    const quizzes = content.filter((item) => item.type === 'quiz').length;
    const style = subjectStyle(course.subject);
    const [bg, color] = style.split(';');
    const card = document.createElement('article');
    card.className = 'course-card fade-in';
    card.innerHTML = `
      <div class="course-card-header">
        <div>
          <div class="course-name">${esc(course.code)}: ${esc(course.name)}</div>
          <div class="course-meta">
            <span>${esc(course.instructor || 'Education Hub')}</span>
            <span>${Number(course.credits || 0)} credits</span>
            <span>${content.length} items</span>
          </div>
        </div>
        <span class="pill" style="background:${bg};${color || ''};white-space:nowrap;">${esc(course.subject)}</span>
      </div>
      ${course.description ? `<p class="course-desc">${esc(course.description)}</p>` : ''}
      <div class="course-content-pills">
        ${videos ? `<span class="content-pill video">${videos} videos</span>` : ''}
        ${notes ? `<span class="content-pill note">${notes} notes</span>` : ''}
        ${quizzes ? `<span class="content-pill quiz">${quizzes} quizzes</span>` : ''}
      </div>
      <div class="course-actions">
        <a href="./course-detail.html?id=${encodeURIComponent(course._id)}" class="btn btn-primary" style="padding:9px 20px;font-size:0.9rem;">See Course</a>
      </div>`;
    list.append(card);
  });

  renderRecent(visibleCourses);
  renderProgressSidebar();
}

async function refresh() {
  try {
    await loadCourses();
    render();
  } catch (error) {
    document.getElementById('courseList').innerHTML = `<div class="empty-state"><p style="font-size:1.1rem;">Unable to load courses.</p><p class="muted" style="font-size:0.9rem;">${esc(error.message)}</p></div>`;
  }
}

async function init() {
  document.getElementById('courseSearch')?.addEventListener('input', render);
  await refresh();
  stopRealtime = startPolling(refresh, 12000);
  window.addEventListener('beforeunload', () => stopRealtime && stopRealtime());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
