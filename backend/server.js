// backend/server.js
// Entry point for the ShareRide-AI backend API.
// Run with: npm run dev  (or)  npm start

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const { testConnection } = require('./config/db');
const { startScheduler } = require('./utils/scheduler');
const { generalApiLimiter } = require('./middleware/rateLimiter');

const app = express();
const PORT = process.env.PORT || 5000;

// ---------- Core middleware ----------
// crossOriginResourcePolicy: 'cross-origin' is required because the
// frontend (different port) needs to load images from /uploads -
// helmet's default policy blocks this and would silently break the
// admin document review screen.
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(cors({
  // Supports multiple comma-separated origins in CLIENT_URL (e.g.
  // "http://localhost:3000,http://10.238.220.35:3000") so testing on
  // the laptop itself (localhost) and testing on a phone over the
  // same LAN (via your laptop's IP) both work at the same time,
  // without needing to reconfigure anything when you switch between
  // them. Falls back to localhost only if CLIENT_URL isn't set.
  origin: (origin, callback) => {
    const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim());
    // requests with no origin (e.g. curl, mobile apps, server-to-server) are allowed through
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: ${origin} is not in CLIENT_URL`));
    }
  },
  credentials: true,
}));
app.use(express.json());           // parse JSON request bodies
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));            // request logging in terminal

// Serves uploaded driver documents (license, RC book, etc) so the
// admin review screen can display them directly by URL.
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Applies to every /api/* route as a baseline defense against abuse -
// specific routes (OTP, login, maps) have their own stricter limits on top.
app.use('/api', generalApiLimiter);

// ---------- Health check route ----------
// Used to verify the server + DB are both alive.
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    project: 'ShareRide-AI',
    timestamp: new Date().toISOString(),
  });
});

// ---------- Route mounting ----------
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/otp', require('./routes/otpRoutes'));
app.use('/api/maps', require('./routes/mapRoutes'));
app.use('/api/matches', require('./routes/matchRoutes'));
app.use('/api/fare', require('./routes/fareRoutes'));
app.use('/api/demand', require('./routes/demandRoutes'));
app.use('/api/admin/anomaly', require('./routes/anomalyRoutes'));
app.use('/api/chatbot', require('./routes/chatbotRoutes'));
app.use('/api/rides', require('./routes/rideRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/driver', require('./routes/driverRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/safety', require('./routes/safetyRoutes'));
app.use('/api/ratings', require('./routes/ratingRoutes'));
app.use('/api/scheduled-rides', require('./routes/scheduledRideRoutes'));
app.use('/api/info', require('./routes/infoRoutes'));
app.use('/api/complaints', require('./routes/complaintRoutes'));
app.use('/api/contact', require('./routes/contactRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/saved-places', require('./routes/savedPlacesRoutes'));
app.use('/api/favorites', require('./routes/favoriteDriverRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
// ---------- 404 handler ----------
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ---------- Global error handler ----------
// Catches thrown errors from routes/middleware so we never leak
// stack traces or secrets in API responses.
// This only ever runs for UNEXPECTED thrown errors (DB failures, bugs,
// etc) - all intentional validation errors already respond directly
// with res.status(400).json({ error: '...' }) before reaching here.
// So it's always safe (dev or prod) to mask err.message: the full
// detail is still logged to the server console for debugging.
app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || 500;
  // Intentional errors (400/403/404/409 - e.g. "This coupon has expired",
  // "That passenger is already answering another request") carry a message
  // meant for the user, so show it. Only unexpected 500s stay masked.
  res.status(status).json({
    error: status < 500 ? err.message : 'Something went wrong on our end. Please try again.',
  });
});

// ---------- Start server ----------
(async () => {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`🚀 ShareRide-AI backend running on http://localhost:${PORT}`);
    startScheduler();
  });
})();