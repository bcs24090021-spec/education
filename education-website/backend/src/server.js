require('dotenv').config();

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error('FATAL: set JWT_SECRET in production');
    process.exit(1);
  }
  process.env.JWT_SECRET = 'dev-insecure-jwt-secret-change-me';
  console.warn('Using default JWT_SECRET (development only). Set JWT_SECRET in .env for real use.');
}

const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB } = require('./db');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const authRoutes         = require('./routes/auth');
const courseResourceRoutes = require('./routes/courseResources');
const forumPostRoutes    = require('./routes/forumPosts');
const bookRoutes         = require('./routes/books');
const orderRoutes        = require('./routes/orders');
const statsRoutes        = require('./routes/stats');
const userProgressRoutes = require('./routes/userProgress');
const userRoutes         = require('./routes/users');
const courseRoutes       = require('./routes/courses');
const announcementRoutes = require('./routes/announcements');

const app  = express();
const port = Number(process.env.PORT) || 5000;
const uploadsPath = path.resolve(__dirname, '../uploads');

// ── CORS ──────────────────────────────────────────────
const allowedOrigin = process.env.FRONTEND_ORIGIN || true;
app.use(cors({ origin: allowedOrigin, credentials: true }));

// ── Body + Logging ────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// ── Serve frontend static files ───────────────────────
const frontendPath = path.resolve(__dirname, '../../frontend');
app.use(express.static(frontendPath));
app.use('/uploads', express.static(uploadsPath));

// ── API Routes ────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ success: true, ok: true, service: 'education-web-api', time: new Date().toISOString() });
});

app.use('/api/auth',             authRoutes);
app.use('/api/course-resources', courseResourceRoutes);
app.use('/api/forum-posts',      forumPostRoutes);
app.use('/api/books',            bookRoutes);
app.use('/api/orders',           orderRoutes);
app.use('/api/stats',            statsRoutes);
app.use('/api/user-progress',    userProgressRoutes);
app.use('/api/users',            userRoutes);
app.use('/api/courses',          courseRoutes);
app.use('/api/announcements',    announcementRoutes);

// ── Error Handlers ────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ── Start ─────────────────────────────────────────────
async function start() {
  await connectDB();
  console.log('✅ Connected to MongoDB Atlas');
  app.listen(port, () => {
    console.log(`🚀 API + Frontend → http://localhost:${port}`);
    console.log(`🔍 Health         → http://localhost:${port}/api/health`);
    console.log(`📊 Stats          → http://localhost:${port}/api/stats`);
  });
}

start().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
