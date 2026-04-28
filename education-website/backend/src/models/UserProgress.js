const mongoose = require('mongoose');

const userProgressSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseResource', required: true },
    progress_percentage: { type: Number, default: 0, min: 0, max: 100 },
    modules_completed: { type: Number, default: 0 },
    total_modules: { type: Number, default: 0 },
    completed_at: { type: Date, default: null },
  },
  { timestamps: true }
);

// Index for fast lookups
userProgressSchema.index({ user_id: 1, course_id: 1 }, { unique: true });

module.exports = mongoose.model('UserProgress', userProgressSchema);
