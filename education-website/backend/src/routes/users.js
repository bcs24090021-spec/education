const express = require('express');
const { body, param, validationResult } = require('express-validator');
const User = require('../models/User');
const Order = require('../models/Order');
const UserProgress = require('../models/UserProgress');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/me/dashboard', requireAuth, async (req, res, next) => {
  try {
    const [user, progress, orders] = await Promise.all([
      User.findById(req.userId).populate('saved_resources'),
      UserProgress.find({ user_id: req.userId }).populate('course_id'),
      Order.find({ user_id: req.userId }).populate('items.book_id').sort({ createdAt: -1 }).limit(10),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: { user: user.toJSON(), progress, orders } });
  } catch (e) {
    next(e);
  }
});

router.patch(
  '/me',
  requireAuth,
  [
    body('name').optional().trim().notEmpty(),
    body('studentId').optional().trim().notEmpty(),
    body('program').optional().trim(),
    body('year').optional().isInt({ min: 1, max: 10 }),
    body('bio').optional().isString(),
    body('email').optional().isEmail().normalizeEmail(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const allowed = ['name', 'studentId', 'program', 'year', 'bio', 'email'];
      const patch = Object.fromEntries(
        Object.entries(req.body).filter(([key, value]) => allowed.includes(key) && value !== undefined)
      );
      const user = await User.findByIdAndUpdate(req.userId, patch, {
        new: true,
        runValidators: true,
      }).populate('saved_resources');

      res.json({ success: true, data: user.toJSON() });
    } catch (e) {
      if (e.code === 11000) {
        e.statusCode = 409;
        e.message = 'Email or student ID already exists';
      }
      next(e);
    }
  }
);

router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, data: users.map((user) => user.toJSON()) });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', [param('id').isMongoId()], async (req, res, next) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Invalid id' });
    }

    const [user, progress, orders] = await Promise.all([
      User.findById(req.params.id).populate('saved_resources'),
      UserProgress.find({ user_id: req.params.id }).populate('course_id'),
      Order.find({ user_id: req.params.id }).sort({ createdAt: -1 }).limit(10),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: { user: user.toJSON(), progress, orders } });
  } catch (e) {
    next(e);
  }
});

router.patch(
  '/:id',
  [
    param('id').isMongoId(),
    body('name').optional().trim().notEmpty(),
    body('email').optional().isEmail().normalizeEmail(),
    body('studentId').optional().trim(),
    body('program').optional().trim(),
    body('year').optional().isInt({ min: 0, max: 10 }),
    body('role').optional().isIn(['student', 'moderator', 'admin']),
    body('status').optional().isIn(['active', 'suspended']),
    body('gpa').optional().isFloat({ min: 0, max: 4 }),
    body('bio').optional().isString(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const user = await User.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      res.json({ success: true, data: user.toJSON() });
    } catch (e) {
      if (e.code === 11000) {
        e.statusCode = 409;
        e.message = 'Email or student ID already exists';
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
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, message: 'Deleted' });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
