const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password_hash: { type: String, required: true },
    role: {
      type: String,
      enum: ['student', 'moderator', 'admin'],
      default: 'student',
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    // Student Profile
    name: { type: String, default: '' },
    studentId: { type: String, unique: true, sparse: true },
    program: { type: String, default: 'Computer Science' },
    year: { type: Number, default: 1 },
    bio: { type: String, default: '' },
    gpa: { type: Number, default: 0, min: 0, max: 4 },
    creditsEarned: { type: Number, default: 0 },
    creditsRequired: { type: Number, default: 120 },
    expectedGrad: { type: String, default: 'May 2027' },
    standing: { type: String, default: 'Good' },
    // Relations
    saved_resources: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CourseResource' }],
    enrolled_courses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CourseResource' }],
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password_hash;
    ret.registeredAt = ret.createdAt;
    ret.lastLogin = ret.updatedAt;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
