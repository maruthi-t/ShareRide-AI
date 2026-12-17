// backend/middleware/rateLimiter.js
// Prevents abuse of OTP-related endpoints (e.g. someone spamming
// resend to flood a victim's inbox, or brute-forcing OTP guesses
// across many IPs). Applied at the route level.

const rateLimit = require('express-rate-limit');

// Applies to: /api/otp/* routes
// Allows 10 requests per 15 minutes per IP - generous enough for
// normal use (register, verify, one or two resends) but blocks abuse.
const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many OTP requests from this device. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter limiter specifically for login, to slow down credential
// stuffing / brute-force password guessing.
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many login attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Applies to: /api/maps/search and /api/maps/reverse
// Nominatim's usage policy caps public server use at ~1 request/second.
// This limiter is a per-IP proxy for that policy. The frontend should
// ALSO debounce search-as-you-type input (~400ms) so this limit is
// rarely even hit during normal typing.
const mapSearchRateLimiter = rateLimit({
  windowMs: 1000,
  max: 2,
  message: { error: 'Too many location searches. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Endpoints the app itself polls on a timer while a page is open. They
// are authenticated, cheap reads/writes and are hit automatically, not
// by a person - counting them toward the general limit meant an idle
// open tab could use up the whole allowance on its own:
//   /api/notifications  - notification bell, every 30s
//   /api/settings       - notification bell, every 30s (+ Settings page)
//   /api/driver/location - driver dashboard GPS sync, every ~20s
//   /api/health         - uptime check
const POLLED_PATHS = [
  '/api/notifications',
  '/api/settings',
  '/api/driver/location',
  '/api/health',
];

// General defense-in-depth limiter for ALL routes, in addition to the
// stricter per-feature limiters above.
//
// The previous limit of 200 requests / 15 min per IP was too low for
// this app: the notification bell alone makes ~4 requests a minute
// (60 per 15 min) from a single open tab, before counting dashboard
// loads, the 4 parallel fare estimates fired on every address change,
// and a second tab or device. That produced 429s on unrelated pages
// (/api/settings, /api/info/insurance-safety, ...).
//
// Production keeps a real cap against scripted abuse/scraping;
// development is deliberately generous so normal testing never trips
// it. The in-memory counters also reset whenever the server restarts.
const isProd = process.env.NODE_ENV === 'production';

const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 600 : 5000,
  // req.originalUrl is used (not req.path) because this limiter is
  // mounted at '/api', which strips that prefix from req.path.
  skip: (req) => POLLED_PATHS.some((p) => req.originalUrl.startsWith(p)),
  message: { error: 'Too many requests from this device. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { otpRateLimiter, loginRateLimiter, mapSearchRateLimiter, generalApiLimiter };