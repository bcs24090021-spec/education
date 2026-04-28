const express = require('express');
const { body, param, validationResult } = require('express-validator');
const ForumPost = require('../models/ForumPost');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

const statusValues = ['pending', 'approved', 'rejected'];

router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && statusValues.includes(status)) {
      filter.status = status;
    }
    const list = await ForumPost.find(filter)
      .populate('user_id', 'username email role')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const doc = await ForumPost.findById(req.params.id).populate(
      'user_id',
      'username email role'
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    res.json({ success: true, data: doc });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/',
  [
    body('title').trim().notEmpty(),
    body('content').trim().notEmpty(),
    body('category').optional().isIn(['Question', 'Discussion', 'Announcement', 'Resource']),
    body('tags').optional().isArray(),
    body('status').optional().isIn(statusValues),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const payload = {
        title: req.body.title,
        content: req.body.content,
        category: req.body.category || 'Discussion',
        tags: (req.body.tags || []).filter(Boolean),
      };
      if (req.userId) {
        payload.user_id = req.userId;
      }
      if (req.body.status) {
        payload.status = req.body.status;
      }
      const doc = await ForumPost.create(payload);
      await doc.populate('user_id', 'username email role');
      res.status(201).json({ success: true, data: doc });
    } catch (e) {
      next(e);
    }
  }
);

router.put(
  '/:id',
  [param('id').isMongoId()],
  [
    body('title').optional().trim().notEmpty(),
    body('content').optional().trim().notEmpty(),
    body('category').optional().isIn(['Question', 'Discussion', 'Announcement', 'Resource']),
    body('tags').optional().isArray(),
    body('status').optional().isIn(statusValues),
  ],
  async (req, res, next) => {
    try {
      const v = validationResult(req);
      if (!v.isEmpty()) {
        return res.status(400).json({ success: false, errors: v.array() });
      }
      const doc = await ForumPost.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Post not found' });
      }
      Object.assign(doc, req.body);
      await doc.save();
      await doc.populate('user_id', 'username email role');
      res.json({ success: true, data: doc });
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/:id/replies',
  requireAuth,
  [param('id').isMongoId(), body('text').trim().notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const doc = await ForumPost.findById(req.params.id).populate('user_id', 'username email role');
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Post not found' });
      }
      const user = await require('../models/User').findById(req.userId);
      doc.replies.push({
        author_id: req.userId,
        author_name: user?.name || user?.username || 'Student',
        text: req.body.text,
      });
      await doc.save();
      res.status(201).json({ success: true, data: doc });
    } catch (e) {
      next(e);
    }
  }
);

router.post('/:id/likes/toggle', requireAuth, [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }
    const doc = await ForumPost.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    const liked = doc.likes.some((id) => id.toString() === req.userId);
    if (liked) {
      doc.likes = doc.likes.filter((id) => id.toString() !== req.userId);
    } else {
      doc.likes.push(req.userId);
    }
    await doc.save();
    res.json({ success: true, data: { liked: !liked, likes: doc.likes.length } });
  } catch (e) {
    next(e);
  }
});

router.delete(
  '/:id',
  [param('id').isMongoId()],
  async (req, res, next) => {
    try {
      if (!validationResult(req).isEmpty()) {
        return res.status(400).json({ success: false, message: 'Invalid id' });
      }
      const doc = await ForumPost.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Post not found' });
      }
      await doc.deleteOne();
      res.json({ success: true, message: 'Deleted' });
    } catch (e) {
      next(e);
    }
  }
);

router.patch(
  '/:id/moderate',
  [param('id').isMongoId(), body('status').isIn(statusValues)],
  async (req, res, next) => {
    try {
      const v = validationResult(req);
      if (!v.isEmpty()) {
        return res.status(400).json({ success: false, errors: v.array() });
      }
      const doc = await ForumPost.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status },
        { new: true, runValidators: true }
      ).populate('user_id', 'username email role');
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Post not found' });
      }
      res.json({ success: true, data: doc });
    } catch (e) {
      next(e);
    }
  }
);

module.exports = router;
