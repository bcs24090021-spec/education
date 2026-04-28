const express = require('express');
const User = require('../models/User');
const Course = require('../models/Course');
const CourseResource = require('../models/CourseResource');
const ForumPost = require('../models/ForumPost');
const Book = require('../models/Book');
const Order = require('../models/Order');

const router = express.Router();

// GET /api/stats  — live platform numbers for the homepage
router.get('/', async (_req, res, next) => {
  try {
    const [students, courses, posts, books, orders] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      Course.countDocuments().then((count) => (count > 0 ? count : CourseResource.distinct('subject').then((s) => s.length))),
      ForumPost.countDocuments({ status: 'approved' }),
      Book.countDocuments(),
      Order.countDocuments({ status: 'completed' }),
    ]);

    res.json({
      success: true,
      data: { students, courses, posts, books, orders },
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
