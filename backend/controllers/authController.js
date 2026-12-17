// backend/controllers/authController.js
// Handles HTTP request/response for auth routes.
// All actual database/password logic lives in services/authService.js.

const authService = require('../services/authService');
const fs = require('fs');
const path = require('path');
const otpService = require('../services/otpService');

const VALID_LANGUAGES = ['en', 'kn', 'hi', 'te', 'ta', 'ml'];
const VALID_VEHICLE_TYPES = ['BIKE', 'AUTO', 'CAR', 'SUV'];

// Basic reusable validators (kept simple and dependency-light;
// can be swapped for express-validator middleware later if desired)
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function isValidPhone(phone) {
  return /^[0-9]{10}$/.test(phone);
}

// ------------------------------------------------------------------
// POST /api/auth/register/passenger
// ------------------------------------------------------------------
async function registerPassenger(req, res, next) {
  try {
    const { fullName, email, phone, password, confirmPassword, preferredLanguage } = req.body;

    if (!fullName || !email || !phone || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Phone number must be 10 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }
    if (preferredLanguage && !VALID_LANGUAGES.includes(preferredLanguage)) {
      return res.status(400).json({ error: 'Invalid language selection' });
    }

    const result = await authService.registerPassenger({
      fullName, email, phone, password, preferredLanguage,
    });

    await otpService.generateAndSendOTP(email, 'PASSENGER_REGISTRATION', result.userId);

    res.status(201).json({
      message: 'Registration successful. An OTP has been sent to your email for verification.',
      userId: result.userId,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/auth/register/driver
// ------------------------------------------------------------------
async function registerDriver(req, res, next) {
  try {
    const {
      fullName, email, phone, password, confirmPassword, preferredLanguage,
      licenseNumber, licenseExpiry,
      vehicleType, vehicleModel, vehicleNumber, seatCapacity,
    } = req.body;

    if (!fullName || !email || !phone || !password || !confirmPassword ||
        !licenseNumber || !vehicleType || !vehicleModel || !vehicleNumber) {
      return res.status(400).json({ error: 'All required fields must be filled' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Phone number must be 10 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }
    if (!VALID_VEHICLE_TYPES.includes(vehicleType)) {
      return res.status(400).json({ error: 'Invalid vehicle type' });
    }
    if (preferredLanguage && !VALID_LANGUAGES.includes(preferredLanguage)) {
      return res.status(400).json({ error: 'Invalid language selection' });
    }

    const result = await authService.registerDriver({
      fullName, email, phone, password, preferredLanguage,
      licenseNumber, licenseExpiry,
      vehicleType, vehicleModel, vehicleNumber, seatCapacity,
    });

    await otpService.generateAndSendOTP(email, 'DRIVER_REGISTRATION', result.userId);

    res.status(201).json({
      message: 'Registration successful. An OTP has been sent to your email. After verifying, upload your documents for admin review.',
      userId: result.userId,
      driverId: result.driverId,
      verificationStatus: result.verificationStatus,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/auth/login
// ------------------------------------------------------------------
async function login(req, res, next) {
  try {
    const { identifier, password } = req.body; // identifier = email or phone

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required' });
    }

    const { token, user } = await authService.loginUser(identifier, password);

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
        preferredLanguage: user.preferred_language,
        avatarPath: user.avatar_path,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/auth/me
// Protected route - requires a valid JWT (verifyToken middleware).
// Returns the logged-in user's own profile. This is the pattern every
// future protected route (rides, dashboards, admin) will follow:
// req.user.userId and req.user.role come from the decoded JWT.
// ------------------------------------------------------------------
async function getMyProfile(req, res, next) {
  try {
    const user = await authService.findUserById(req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Normalized to camelCase to match the shape /auth/login returns -
    // the frontend should never need to handle two different field
    // naming conventions for the same "user" object.
    res.status(200).json({
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        preferredLanguage: user.preferred_language,
        avatarPath: user.avatar_path,
        isEmailVerified: !!user.is_email_verified,
        isActive: !!user.is_active,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, phone, preferredLanguage } = req.body;
    const VALID_LANGUAGES = ['en', 'kn', 'hi', 'te', 'ta', 'ml'];

    if (preferredLanguage && !VALID_LANGUAGES.includes(preferredLanguage)) {
      return res.status(400).json({ error: 'Invalid language selection' });
    }
    if (phone && !/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({ error: 'Phone number must be 10 digits' });
    }

    await authService.updateProfile(req.user.userId, { fullName, phone, preferredLanguage });
    const user = await authService.findUserById(req.user.userId);

    res.status(200).json({
      message: 'Profile updated',
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        preferredLanguage: user.preferred_language,
        avatarPath: user.avatar_path,
        isEmailVerified: !!user.is_email_verified,
        isActive: !!user.is_active,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/auth/admin-setup
// Hidden bootstrap endpoint - creates an admin account, but only if
// the caller provides the correct ADMIN_SETUP_KEY (set in backend/.env).
// Not linked from any UI navigation; reached only via /admin-setup.
// ------------------------------------------------------------------
async function adminSetup(req, res, next) {
  try {
    const { fullName, email, phone, password, confirmPassword, setupKey } = req.body;

    const expectedKey = process.env.ADMIN_SETUP_KEY;
    if (!expectedKey) {
      return res.status(503).json({ error: 'Admin setup is not configured (ADMIN_SETUP_KEY missing in backend/.env)' });
    }
    if (!setupKey || setupKey !== expectedKey) {
      return res.status(403).json({ error: 'Incorrect setup key' });
    }

    if (!fullName || !email || !phone || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Phone number must be 10 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const result = await authService.registerAdmin({ fullName, email, phone, password });
    res.status(201).json({ message: 'Admin account created. You can now log in.', ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { registerPassenger, registerDriver, login, getMyProfile, updateProfile, adminSetup, uploadAvatar };

// ------------------------------------------------------------------
// POST /api/auth/avatar
// multipart/form-data: { avatar: <file> }
// Works for any authenticated role (passenger, driver, admin).
// ------------------------------------------------------------------
async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded (field name must be "avatar")' });
    }

    const relativePath = `/uploads/avatars/${req.file.filename}`;
    const oldPath = await authService.updateAvatar(req.user.userId, relativePath);

    if (oldPath) {
      fs.unlink(path.join(__dirname, '..', oldPath), () => {}); // best-effort
    }

    res.status(200).json({ message: 'Profile photo updated', avatarPath: relativePath });
  } catch (err) {
    next(err);
  }
}