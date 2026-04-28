const $ = (id) => document.getElementById(id);

let courses = [];
let editingCourseId = null;
let deletingCourseId = null;
let activeContentType = 'video';
let viewingContent = null;
let stopRealtime = null;
let quizQuestionCount = 0;
let pendingNoteFile = null;

function esc(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeContentType(type) {
  return {
    video: 'video_tutorial',
    note: 'lecture_note',
    quiz: 'interactive_quiz',
  }[type] || 'lecture_note';
}

function resetUploadForm() {
  $('uploadTitle').value = '';
  $('uploadWeek').value = '';
  $('uploadDesc').value = '';
  $('uploadVideoUrl').value = '';
  $('uploadDuration').value = '';
  $('uploadNoteUrl').value = '';
  $('fileInput').value = '';
  pendingNoteFile = null;
  $('fileDropLabel').textContent = 'Click to browse or drag & drop';
  $('uploadQuizTime').value = '';
  $('quizQnA').innerHTML = '';
  quizQuestionCount = 0;
  showMsg('uploadMsg', '');
  if (activeContentType === 'quiz') {
    addQuizQuestion();
  }
}

function addQuizQuestion(question = {}) {
  quizQuestionCount += 1;
  const questionId = `quizQuestion${quizQuestionCount}`;
  const options = Array.isArray(question.options) && question.options.length
    ? [...question.options, '', '', '', ''].slice(0, 4)
    : ['', '', '', ''];
  const correctIndex = Number.isInteger(question.correct) ? question.correct : 0;

  const wrap = document.createElement('div');
  wrap.className = 'quiz-question';
  wrap.dataset.questionId = questionId;
  wrap.innerHTML = `
    <div class="quiz-q-header">
      <strong>Question ${quizQuestionCount}</strong>
      <button type="button" class="remove-q-btn" aria-label="Remove question">&times;</button>
    </div>
    <input type="text" class="quiz-question-input" placeholder="Enter the MCQ question" value="${esc(question.question || '')}" />
    <div class="quiz-options">
      ${options
        .map(
          (option, index) => `
            <label class="quiz-option-row">
              <input type="radio" name="${questionId}-correct" value="${index}" ${index === correctIndex ? 'checked' : ''} />
              <input type="text" class="quiz-option-input" placeholder="Option ${index + 1}" value="${esc(option)}" />
            </label>`
        )
        .join('')}
    </div>`;

  wrap.querySelector('.remove-q-btn').addEventListener('click', () => {
    wrap.remove();
    renumberQuizQuestions();
  });

  $('quizQnA').append(wrap);
}

function renumberQuizQuestions() {
  const questions = $('quizQnA').querySelectorAll('.quiz-question');
  questions.forEach((questionEl, index) => {
    const number = index + 1;
    questionEl.querySelector('.quiz-q-header strong').textContent = `Question ${number}`;
  });
}

function collectQuizQuestions() {
  const questionEls = [...$('quizQnA').querySelectorAll('.quiz-question')];
  const questions = questionEls.map((questionEl, index) => {
    const questionText = questionEl.querySelector('.quiz-question-input').value.trim();
    const optionInputs = [...questionEl.querySelectorAll('.quiz-option-input')];
    const options = optionInputs.map((input) => input.value.trim());
    const correctInput = questionEl.querySelector('input[type="radio"]:checked');
    const correct = Number(correctInput?.value || 0);

    if (!questionText) {
      throw new Error(`Question ${index + 1} needs a question text.`);
    }

    if (options.some((option) => !option)) {
      throw new Error(`Question ${index + 1} must have 4 answer options.`);
    }

    return {
      question: questionText,
      options,
      correct,
    };
  });

  if (!questions.length) {
    throw new Error('Add at least one MCQ question for the quiz.');
  }

  return questions;
}

function selectedNoteFile() {
  return pendingNoteFile || $('fileInput').files?.[0] || null;
}

function updateNoteFileLabel() {
  const file = selectedNoteFile();
  $('fileDropLabel').textContent = file ? file.name : 'Click to browse or drag & drop';
}

async function refreshCourses() {
  const response = await CoursesAPI.list();
  courses = response.data || [];
  render();
  populateSelects();
}

function filteredCourses() {
  const kw = ($('courseSearch').value || '').trim().toLowerCase();
  const subject = $('courseSubjectFilter').value;
  return courses.filter((course) => {
    return (
      (!kw ||
        String(course.name || '').toLowerCase().includes(kw) ||
        String(course.code || '').toLowerCase().includes(kw)) &&
      (!subject || course.subject === subject)
    );
  });
}

function updateStats() {
  $('sTotalCourses').textContent = courses.length;
  $('sTotalVideos').textContent = courses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.resource_type === 'video_tutorial').length, 0);
  $('sTotalNotes').textContent = courses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.resource_type === 'lecture_note').length, 0);
  $('sTotalQuizzes').textContent = courses.reduce((sum, course) => sum + (course.content || []).filter((item) => item.resource_type === 'interactive_quiz').length, 0);
}

function render() {
  updateStats();
  const subjects = [...new Set(courses.map((course) => course.subject).filter(Boolean))];
  $('courseSubjectFilter').innerHTML = '<option value="">All Subjects</option>';
  subjects.forEach((subject) => {
    const option = document.createElement('option');
    option.value = subject;
    option.textContent = subject;
    $('courseSubjectFilter').append(option);
  });

  const tbody = $('courseTableBody');
  const list = filteredCourses();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="table-empty">No courses found.</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  list.forEach((course) => {
    const videos = (course.content || []).filter((item) => item.resource_type === 'video_tutorial').length;
    const notes = (course.content || []).filter((item) => item.resource_type === 'lecture_note').length;
    const quizzes = (course.content || []).filter((item) => item.resource_type === 'interactive_quiz').length;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong style="display:block;">${esc(course.name)}</strong><span style="font-size:0.8rem;color:var(--text-muted);">${esc(course.code)} - ${Number(course.credits || 0)} credits</span></td>
      <td><span class="pill">${esc(course.subject)}</span></td>
      <td>${esc(course.instructor || 'Education Hub')}</td>
      <td style="text-align:center;">${videos}</td>
      <td style="text-align:center;">${notes}</td>
      <td style="text-align:center;">${quizzes}</td>
      <td><span class="status-pill ${course.status === 'active' ? 'active' : 'suspended'}">${esc(course.status)}</span></td>
      <td>
        <div class="action-btns">
          <button class="btn btn-outline btn-icon up-btn" data-id="${course._id}">Upload</button>
          <button class="btn btn-outline btn-icon edit-btn" data-id="${course._id}">Edit</button>
          <button class="btn btn-danger btn-icon del-btn" data-id="${course._id}">Delete</button>
        </div>
      </td>`;
    tr.querySelector('.up-btn').addEventListener('click', () => switchToUpload(course._id));
    tr.querySelector('.edit-btn').addEventListener('click', () => openCourseModal(course._id));
    tr.querySelector('.del-btn').addEventListener('click', () => openDeleteModal(course._id));
    tbody.append(tr);
  });

  refreshModuleList();
}

function populateSelects() {
  ['uploadCourse', 'contentCourseSelect'].forEach((id) => {
    const select = $(id);
    const current = select.value;
    select.innerHTML = '<option value="">Select a course</option>';
    courses.forEach((course) => {
      const option = document.createElement('option');
      option.value = course._id;
      option.textContent = `${course.code}: ${course.name}`;
      select.append(option);
    });
    if (current) select.value = current;
  });
}

function refreshModuleList() {
  const courseId = $('contentCourseSelect').value;
  const container = $('contentModuleList');
  if (!courseId) {
    container.innerHTML = '<p class="muted" style="text-align:center;padding:32px 0;font-size:0.9rem;">Select a course to view its content.</p>';
    return;
  }
  const course = courses.find((item) => item._id === courseId);
  const items = course?.content || [];
  if (!items.length) {
    container.innerHTML = '<p class="muted" style="text-align:center;padding:24px 0;font-size:0.9rem;">No content yet. Upload something!</p>';
    return;
  }
  container.innerHTML = '';
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'content-item';
    row.innerHTML = `
      <div class="content-type-icon">${item.resource_type === 'video_tutorial' ? 'Video' : item.resource_type === 'interactive_quiz' ? 'Quiz' : 'Note'}</div>
      <div class="content-item-info">
        <div class="content-item-title">${esc(item.title)}</div>
        <div class="content-item-meta">${esc(item.week_label || item.module_title || '')}</div>
      </div>`;
    row.addEventListener('click', () => openContentModal(courseId, item._id));
    container.append(row);
  });
}

function switchToUpload(courseId) {
  document.querySelector('.admin-tab[data-tab="tabContent"]').click();
  $('uploadCourse').value = courseId;
  $('contentCourseSelect').value = courseId;
  resetUploadForm();
  refreshModuleList();
}

function openCourseModal(courseId = null) {
  editingCourseId = courseId;
  const course = courses.find((item) => item._id === courseId);
  $('courseModalTitle').textContent = course ? 'Edit Course' : 'New Course';
  $('saveCourseLabel').textContent = course ? 'Save Changes' : 'Create Course';
  $('cName').value = course?.name || '';
  $('cCode').value = course?.code || '';
  $('cSubject').value = course?.subject || '';
  $('cInstructor').value = course?.instructor || '';
  $('cCredits').value = course?.credits || 3;
  $('cDesc').value = course?.description || '';
  $('cStatus').value = course?.status || 'active';
  $('courseModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeCourseModal() {
  $('courseModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function saveCourse() {
  const payload = {
    name: $('cName').value.trim(),
    code: $('cCode').value.trim(),
    subject: $('cSubject').value.trim(),
    instructor: $('cInstructor').value.trim(),
    credits: Number($('cCredits').value || 0),
    description: $('cDesc').value.trim(),
    status: $('cStatus').value,
  };

  try {
    if (editingCourseId) {
      await CoursesAPI.update(editingCourseId, payload);
    } else {
      await CoursesAPI.create(payload);
    }
    closeCourseModal();
    await refreshCourses();
  } catch (error) {
    showMsg('courseModalMsg', error.message || 'Unable to save course.', 'error');
  }
}

function openDeleteModal(courseId) {
  deletingCourseId = courseId;
  const course = courses.find((item) => item._id === courseId);
  $('delCourseName').textContent = `"${course?.name || 'course'}"`;
  $('delCourseModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeDeleteModal() {
  $('delCourseModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function deleteCourse() {
  if (!deletingCourseId) return;
  await CoursesAPI.delete(deletingCourseId);
  closeDeleteModal();
  await refreshCourses();
}

async function uploadContent() {
  const courseId = $('uploadCourse').value;
  if (!courseId) {
    showMsg('uploadMsg', 'Select a course first.', 'error');
    return;
  }
  try {
    const title = $('uploadTitle').value.trim();
    if (!title) {
      throw new Error('Title is required.');
    }

    const basePayload = {
      title,
      module_title: $('uploadWeek').value.trim() || 'General',
      resource_type: normalizeContentType(activeContentType),
      week_label: $('uploadWeek').value.trim(),
      description: $('uploadDesc').value.trim(),
      duration: activeContentType === 'video' ? $('uploadDuration').value.trim() : $('uploadQuizTime').value.trim(),
      quiz_questions: [],
    };
    let payload = basePayload;

    if (activeContentType === 'video') {
      const videoUrl = $('uploadVideoUrl').value.trim();
      if (!videoUrl) throw new Error('Video URL is required for video content.');
      payload = { ...basePayload, content_url: videoUrl };
    } else if (activeContentType === 'note') {
      const noteFile = selectedNoteFile();
      const noteUrl = $('uploadNoteUrl').value.trim();
      if (!noteFile && !noteUrl) throw new Error('Upload a PDF file or enter a note URL.');
      if (noteFile) {
        const mime = String(noteFile.type || '').toLowerCase();
        const looksLikePdf = /\.pdf$/i.test(noteFile.name) || mime.includes('pdf');
        if (!looksLikePdf) {
          throw new Error('Only PDF files are supported for lecture notes.');
        }
        payload = new FormData();
        Object.entries(basePayload).forEach(([key, value]) => {
          if (key === 'quiz_questions') return;
          payload.append(key, value);
        });
        payload.append('file', noteFile);
      } else {
        payload = { ...basePayload, content_url: noteUrl };
      }
    } else if (activeContentType === 'quiz') {
      payload = {
        ...basePayload,
        quiz_questions: collectQuizQuestions(),
        content_url: '',
      };
    }

    await CoursesAPI.createContent(courseId, payload);
    resetUploadForm();
    await refreshCourses();
    showMsg('uploadMsg', 'Content published successfully.', 'ok');
  } catch (error) {
    showMsg('uploadMsg', error.message || 'Unable to publish content.', 'error');
  }
}

function openContentModal(courseId, contentId) {
  const course = courses.find((item) => item._id === courseId);
  const content = course?.content?.find((item) => item._id === contentId);
  if (!content) return;
  viewingContent = { courseId, contentId };
  const questionPreview = (content.quiz_questions || []).length
    ? `
      <div style="display:grid;gap:10px;">
        ${(content.quiz_questions || [])
          .map(
            (question, index) => `
              <div class="quiz-preview-item">
                <div class="q-text">Q${index + 1}. ${esc(question.question || 'Question')}</div>
                ${(question.options || [])
                  .map(
                    (option, optionIndex) => `
                      <div class="q-opt${optionIndex === Number(question.correct || 0) ? ' correct' : ''}">
                        ${String.fromCharCode(65 + optionIndex)}. ${esc(option)}
                      </div>`
                  )
                  .join('')}
              </div>`
          )
          .join('')}
      </div>`
    : '';
  $('contentModalTitle').textContent = content.title;
  $('contentModalBody').innerHTML = `
    <div class="content-detail-row"><span>Type</span><strong>${esc(content.resource_type)}</strong></div>
    <div class="content-detail-row"><span>Week/Module</span><strong>${esc(content.week_label || content.module_title || '-')}</strong></div>
    <div class="content-detail-row"><span>URL</span><strong>${esc(content.content_url || '-')}</strong></div>
    <div class="content-detail-row"><span>Description</span><strong>${esc(content.description || '-')}</strong></div>
    ${content.resource_type === 'interactive_quiz' ? `<div class="content-detail-row"><span>Questions</span><strong>${(content.quiz_questions || []).length}</strong></div>${questionPreview}` : ''}`;
  $('contentModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeContentModal() {
  $('contentModal').style.display = 'none';
  document.body.style.overflow = '';
}

async function deleteContent() {
  if (!viewingContent) return;
  await CoursesAPI.deleteContent(viewingContent.courseId, viewingContent.contentId);
  closeContentModal();
  await refreshCourses();
}

function bindEvents() {
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      $('tabCourses').style.display = tab.dataset.tab === 'tabCourses' ? '' : 'none';
      $('tabContent').style.display = tab.dataset.tab === 'tabContent' ? '' : 'none';
    });
  });
  document.querySelectorAll('.type-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.type-tab').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      activeContentType = tab.dataset.type;
      $('videoFields').style.display = activeContentType === 'video' ? '' : 'none';
      $('notesFields').style.display = activeContentType === 'note' ? '' : 'none';
      $('quizFields').style.display = activeContentType === 'quiz' ? '' : 'none';
      showMsg('uploadMsg', '');
      if (activeContentType === 'quiz' && !$('quizQnA').children.length) {
        addQuizQuestion();
      }
    });
  });
  $('addCourseBtn').addEventListener('click', () => openCourseModal());
  $('saveCourseBtn').addEventListener('click', saveCourse);
  $('closeCourseModal').addEventListener('click', closeCourseModal);
  $('cancelCourseModal').addEventListener('click', closeCourseModal);
  $('confirmDelCourse').addEventListener('click', deleteCourse);
  document.querySelectorAll('.delc-close').forEach((btn) => btn.addEventListener('click', closeDeleteModal));
  $('uploadBtn').addEventListener('click', uploadContent);
  $('addQuestionBtn').addEventListener('click', () => addQuizQuestion());
  $('fileDrop').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', () => {
    pendingNoteFile = $('fileInput').files?.[0] || null;
    updateNoteFileLabel();
  });
  $('fileDrop').addEventListener('dragover', (event) => {
    event.preventDefault();
    $('fileDrop').classList.add('drag-over');
  });
  $('fileDrop').addEventListener('dragleave', () => $('fileDrop').classList.remove('drag-over'));
  $('fileDrop').addEventListener('drop', (event) => {
    event.preventDefault();
    $('fileDrop').classList.remove('drag-over');
    const files = event.dataTransfer?.files;
    if (!files?.length) return;
    pendingNoteFile = files[0];
    updateNoteFileLabel();
  });
  $('contentCourseSelect').addEventListener('change', refreshModuleList);
  $('closeContentModal').addEventListener('click', closeContentModal);
  $('closeContentModalBtn').addEventListener('click', closeContentModal);
  $('deleteContentBtn').addEventListener('click', deleteContent);
  $('courseSearch').addEventListener('input', render);
  $('courseSubjectFilter').addEventListener('change', render);
}

async function init() {
  bindEvents();
  addQuizQuestion();
  await refreshCourses();
  stopRealtime = startPolling(refreshCourses, 15000);
  window.addEventListener('beforeunload', () => stopRealtime && stopRealtime());
}

init().catch((error) => {
  showMsg('coursesMsg', error.message || 'Unable to load courses.', 'error');
});
