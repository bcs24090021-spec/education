const express = require('express');
const { param, body, validationResult } = require('express-validator');
const UserProgress = require('../models/UserProgress');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get user's course progress
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const progress = await UserProgress.find({ user_id: req.userId })
      .populate('course_id', 'subject module_title resource_type title')
      .sort({ updatedAt: -1 });
    res.json({ success: true, data: progress });
  } catch (e) {
    next(e);
  }
});

// Update progress for a course
router.patch(
  '/:id',
  requireAuth,
  [
    param('id').isMongoId(),
    body('progress_percentage').optional().isInt({ min: 0, max: 100 }),
    body('modules_completed').optional().isInt({ min: 0 }),
    body('total_modules').optional().isInt({ min: 0 }),
  ],
  async (req, res, next) => {
    try {
      const vr = validationResult(req);
      if (!vr.isEmpty()) {
        return res.status(400).json({ success: false, errors: vr.array() });
      }

      const progress = await UserProgress.findById(req.params.id);
      if (!progress) {
        return res.status(404).json({ success: false, message: 'Progress record not found' });
      }

      // Check ownership
      if (progress.user_id.toString() !== req.userId) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }

      // Update fields
      if (req.body.progress_percentage !== undefined) progress.progress_percentage = req.body.progress_percentage;
      if (req.body.modules_completed !== undefined) progress.modules_completed = req.body.modules_completed;
      if (req.body.total_modules !== undefined) progress.total_modules = req.body.total_modules;

      // Mark as completed if 100%
      if (progress.progress_percentage === 100 && !progress.completed_at) {
        progress.completed_at = new Date();
      }

      await progress.save();
      res.json({ success: true, data: progress });
    } catch (e) {
      next(e);
    }
  }
);

module.exports = router;
