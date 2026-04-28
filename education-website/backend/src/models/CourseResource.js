const mongoose = require('mongoose');

const courseResourceSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true },
    course_code: { type: String, default: '' },
    module_title: { type: String, required: true },
    resource_type: {
      type: String,
      enum: ['lecture_note', 'video_tutorial', 'interactive_quiz'],
      required: true,
    },
    title: { type: String, required: true },
    content_url: { type: String },
    week_label: { type: String, default: '' },
    description: { type: String, default: '' },
    duration: { type: String, default: '' },
    file_name: { type: String, default: '' },
    quiz_questions: [
      {
        question: { type: String, default: '' },
        options: [{ type: String }],
        correct: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('CourseResource', courseResourceSchema);
