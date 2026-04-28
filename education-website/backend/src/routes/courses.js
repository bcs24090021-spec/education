const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { body, param, validationResult } = require('express-validator');
const Course = require('../models/Course');
const CourseResource = require('../models/CourseResource');
const router = express.Router();

const resourceTypeValues = ['lecture_note', 'video_tutorial', 'interactive_quiz'];
const resourceTypeAliases = {
  note: 'lecture_note',
  video: 'video_tutorial',
  quiz: 'interactive_quiz',
};
const uploadsDir = path.resolve(__dirname, '../../uploads/notes');

fs.mkdirSync(uploadsDir, { recursive: true });

function safeBaseName(name) {
  return String(name || 'file')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
    cb(null, `${Date.now()}-${safeBaseName(file.originalname)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    const looksLikePdf = ext === '.pdf' || mime.includes('pdf');
    if (!looksLikePdf) {
      cb(new Error('Only PDF files are allowed'));
      return;
    }
    cb(null, true);
  },
});

function uploadSinglePdf(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    err.statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      err.message = 'PDF size must be 10MB or less';
    }
    next(err);
  });
}

async function hydrateCourse(course) {
  const resources = await CourseResource.find({ course_code: course.code }).sort({ createdAt: -1 });
  return { ...course.toJSON(), content: resources };
}

router.get('/', async (_req, res, next) => {
  try {
    const courses = await Course.find().sort({ subject: 1, code: 1 });
    const hydrated = await Promise.all(courses.map(hydrateCourse));
    res.json({ success: true, data: hydrated });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/',
  [
    body('code').trim().notEmpty(),
    body('name').trim().notEmpty(),
    body('subject').trim().notEmpty(),
    body('instructor').optional().trim(),
    body('credits').optional().isInt({ min: 0 }),
    body('status').optional().isIn(['active', 'draft', 'archived']),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const course = await Course.create(req.body);
      res.status(201).json({ success: true, data: await hydrateCourse(course) });
    } catch (e) {
      if (e.code === 11000) {
        e.statusCode = 409;
        e.message = 'Course code already exists';
      }
      next(e);
    }
  }
);

router.put(
  '/:id',
  [
    param('id').isMongoId(),
    body('code').optional().trim().notEmpty(),
    body('name').optional().trim().notEmpty(),
    body('subject').optional().trim().notEmpty(),
    body('credits').optional().isInt({ min: 0 }),
    body('status').optional().isIn(['active', 'draft', 'archived']),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const existing = await Course.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      const oldCode = existing.code;
      Object.assign(existing, req.body);
      await existing.save();
      if (req.body.code && req.body.code !== oldCode) {
        await CourseResource.updateMany({ course_code: oldCode }, { $set: { course_code: req.body.code } });
      }
      res.json({ success: true, data: await hydrateCourse(existing) });
    } catch (e) {
      if (e.code === 11000) {
        e.statusCode = 409;
        e.message = 'Course code already exists';
      }
      next(e);
    }
  }
);

router.delete('/:id', [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    await CourseResource.deleteMany({ course_code: course.code });
    res.json({ success: true, message: 'Deleted' });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/:id/content',
  uploadSinglePdf,
  async (req, res, next) => {
    try {
      if (!/^[a-f\d]{24}$/i.test(String(req.params.id || ''))) {
        return res.status(400).json({ success: false, message: 'Invalid course id' });
      }

      const resourceTypeRaw = String(req.body.resource_type || '').trim();
      const resourceType = resourceTypeAliases[resourceTypeRaw] || resourceTypeRaw;
      const title = String(req.body.title || '').trim();
      const moduleTitle = String(req.body.module_title || '').trim();
      const contentUrl = String(req.body.content_url || '').trim();

      if (!resourceTypeValues.includes(resourceType)) {
        return res.status(400).json({ success: false, message: 'Invalid content type' });
      }
      if (!title) {
        return res.status(400).json({ success: false, message: 'Title is required' });
      }
      if (!moduleTitle) {
        return res.status(400).json({ success: false, message: 'Module title is required' });
      }
      if (resourceType === 'lecture_note' && !req.file && !contentUrl) {
        return res.status(400).json({ success: false, message: 'Upload a PDF file or provide a note URL' });
      }
      if (resourceType === 'video_tutorial' && !contentUrl) {
        return res.status(400).json({ success: false, message: 'Video URL is required' });
      }

      const course = await Course.findById(req.params.id);
      if (!course) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      const payload = {
        ...req.body,
        resource_type: resourceType,
        title,
        module_title: moduleTitle,
        content_url: contentUrl,
        subject: course.subject,
        course_code: course.code,
      };

      if (req.file) {
        payload.content_url = `/uploads/notes/${req.file.filename}`;
        payload.file_name = req.file.originalname || req.file.filename;
      }

      const resource = await CourseResource.create({
        ...payload,
      });
      res.status(201).json({ success: true, data: resource });
    } catch (e) {
      next(e);
    }
  }
);

router.delete(
  '/:courseId/content/:contentId',
  [param('courseId').isMongoId(), param('contentId').isMongoId()],
  async (req, res, next) => {
    try {
      if (!validationResult(req).isEmpty()) {
        return res.status(400).json({ success: false, message: 'Invalid id' });
      }
      const resource = await CourseResource.findByIdAndDelete(req.params.contentId);
      if (!resource) {
        return res.status(404).json({ success: false, message: 'Content not found' });
      }
      res.json({ success: true, message: 'Deleted' });
    } catch (e) {
      next(e);
    }
  }
);

module.exports = router;
