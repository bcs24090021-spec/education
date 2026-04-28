const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['info', 'warning', 'success'],
      default: 'info',
    },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    published_at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Announcement', announcementSchema);
