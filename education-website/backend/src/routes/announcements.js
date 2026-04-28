const express = require('express');
const Announcement = require('../models/Announcement');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const items = await Announcement.find().sort({ published_at: -1 }).limit(10);
    res.json({ success: true, data: items });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
