// backend/services/authService.js
// All direct database + password logic for authentication lives here.
// Controllers stay thin and just call these functions.

const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { generateToken } = require('../utils/jwtHelper');

const SALT_ROUNDS = 10;

// ------------------------------------------------------------------
// Find a user by email OR phone - used for login and duplicate checks.
// ------------------------------------------------------------------
async function findUserByEmailOrPhone(identifier) {
  const [rows] = await pool.query(
    'SELECT * FROM app_users WHERE email = ? OR phone = ? LIMIT 1',
    [identifier, identifier]
  );
  return rows[0] || null;
}

// ------------------------------------------------------------------
// PASSENGER REGISTRATION
// Creates app_users row + passengers row inside a single transaction,
// so we never end up with one without the other.
// New accounts start is_email_verified = 0 - Step 4 (OTP) activates them.
// ------------------------------------------------------------------
async function registerPassenger({ fullName, email, phone, password, preferredLanguage }) {
  const existing = await findUserByEmailOrPhone(email) || await findUserByEmailOrPhone(phone);
  if (existing) {
    const field = existing.email === email ? 'email' : 'phone';
    const err = new Error(`An account with this ${field} already exists`);
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [userResult] = await connection.query(
      `INSERT INTO app_users (full_name, email, phone, password_hash, role, preferred_language)
       VALUES (?, ?, ?, ?, 'PASSENGER', ?)`,
      [fullName, email, phone, passwordHash, preferredLanguage || 'en']
    );
    const userId = userResult.insertId;

    await connection.query(
      `INSERT INTO passengers (user_id) VALUES (?)`,
      [userId]
    );

    await connection.commit();
    return { userId, email, role: 'PASSENGER' };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

// ------------------------------------------------------------------
// ADMIN SETUP (bootstrap only)
// Used by the hidden /admin-setup page to create the first admin
// account(s). Unlike passenger/driver registration, this skips OTP
// email verification entirely (is_email_verified is set true
// immediately) since it's a one-time trusted setup action, not a
// public signup flow. The route calling this requires a secret
// ADMIN_SETUP_KEY - see controllers/authController.js.
// ------------------------------------------------------------------
async function registerAdmin({ fullName, email, phone, password }) {
  const existing = await findUserByEmailOrPhone(email) || await findUserByEmailOrPhone(phone);
  if (existing) {
    const field = existing.email === email ? 'email' : 'phone';
    const err = new Error(`An account with this ${field} already exists`);
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const [result] = await pool.query(
    `INSERT INTO app_users (full_name, email, phone, password_hash, role, preferred_language, is_email_verified, is_active)
     VALUES (?, ?, ?, ?, 'ADMIN', 'en', 1, 1)`,
    [fullName, email, phone, passwordHash]
  );

  return { userId: result.insertId, email, role: 'ADMIN' };
}

// ------------------------------------------------------------------
// DRIVER REGISTRATION
// Creates app_users + drivers + vehicles rows in one transaction.
// Driver documents are uploaded separately (Step: driver verification module).
// verification_status defaults to PENDING in the schema - admin approves later.
// ------------------------------------------------------------------
async function registerDriver({
  fullName, email, phone, password, preferredLanguage,
  licenseNumber, licenseExpiry,
  vehicleType, vehicleModel, vehicleNumber, seatCapacity,
}) {
  const existing = await findUserByEmailOrPhone(email) || await findUserByEmailOrPhone(phone);
  if (existing) {
    const field = existing.email === email ? 'email' : 'phone';
    const err = new Error(`An account with this ${field} already exists`);
    err.status = 409;
    throw err;
  }

  const [licenseRows] = await pool.query(
    'SELECT driver_id FROM drivers WHERE license_number = ? LIMIT 1',
    [licenseNumber]
  );
  if (licenseRows.length > 0) {
    const err = new Error('This license number is already registered');
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [userResult] = await connection.query(
      `INSERT INTO app_users (full_name, email, phone, password_hash, role, preferred_language)
       VALUES (?, ?, ?, ?, 'DRIVER', ?)`,
      [fullName, email, phone, passwordHash, preferredLanguage || 'en']
    );
    const userId = userResult.insertId;

    const [driverResult] = await connection.query(
      `INSERT INTO drivers (user_id, license_number, license_expiry, verification_status)
       VALUES (?, ?, ?, 'PENDING')`,
      [userId, licenseNumber, licenseExpiry || null]
    );
    const driverId = driverResult.insertId;

    await connection.query(
      `INSERT INTO vehicles (driver_id, vehicle_type, vehicle_model, vehicle_number, seat_capacity)
       VALUES (?, ?, ?, ?, ?)`,
      [driverId, vehicleType, vehicleModel, vehicleNumber, seatCapacity || 4]
    );

    await connection.commit();
    return { userId, driverId, email, role: 'DRIVER', verificationStatus: 'PENDING' };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

// ------------------------------------------------------------------
// LOGIN
// Accepts email OR phone + password. Requires email to be verified.
// ------------------------------------------------------------------
async function loginUser(identifier, password) {
  const user = await findUserByEmailOrPhone(identifier);
  if (!user) {
    const err = new Error('Invalid email/phone or password');
    err.status = 401;
    throw err;
  }

  if (!user.is_active) {
    const err = new Error('This account has been deactivated. Contact support.');
    err.status = 403;
    throw err;
  }

  if (!user.is_email_verified) {
    const err = new Error('Please verify your email before logging in');
    err.status = 403;
    throw err;
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    const err = new Error('Invalid email/phone or password');
    err.status = 401;
    throw err;
  }

  const token = generateToken({ userId: user.user_id, role: user.role });

  // Never send password_hash back to the client
  const { password_hash, ...safeUser } = user;

  return { token, user: safeUser };
}

// ------------------------------------------------------------------
// Called after a successful registration OTP verification.
// Flips is_email_verified so the account can now log in.
// ------------------------------------------------------------------
async function activateAccount(userId) {
  await pool.query(
    'UPDATE app_users SET is_email_verified = 1 WHERE user_id = ?',
    [userId]
  );
}

// ------------------------------------------------------------------
// Find a user by email only - used by the forgot-password flow,
// where we specifically need an email lookup (not phone).
// ------------------------------------------------------------------
async function findUserByEmail(email) {
  const [rows] = await pool.query(
    'SELECT * FROM app_users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] || null;
}

// ------------------------------------------------------------------
// Find a user by their primary key - used by GET /api/auth/me and
// any future feature that needs "the currently logged-in user".
// ------------------------------------------------------------------
async function findUserById(userId) {
  const [rows] = await pool.query(
    `SELECT user_id, full_name, email, phone, role, preferred_language, avatar_path,
            is_email_verified, is_active, created_at
     FROM app_users WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

// ------------------------------------------------------------------
// Called from POST /api/auth/avatar. Replaces the old file on disk
// the same way document/vehicle-photo uploads do.
// ------------------------------------------------------------------
async function updateAvatar(userId, avatarPath) {
  const [[existing]] = await pool.query('SELECT avatar_path FROM app_users WHERE user_id = ?', [userId]);
  await pool.query('UPDATE app_users SET avatar_path = ? WHERE user_id = ?', [avatarPath, userId]);
  return existing ? existing.avatar_path : null; // caller deletes the old file
}

// ------------------------------------------------------------------
// Called at the end of the forgot-password flow, after the reset
// token has been verified.
// ------------------------------------------------------------------
async function updatePassword(userId, newPassword) {
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await pool.query(
    'UPDATE app_users SET password_hash = ? WHERE user_id = ?',
    [passwordHash, userId]
  );
}

// ------------------------------------------------------------------
// Called from PATCH /api/auth/profile. Updates only the fields that
// were actually passed in (fullName/phone/preferredLanguage), so a
// partial update never accidentally blanks out the others.
// ------------------------------------------------------------------
async function updateProfile(userId, { fullName, phone, preferredLanguage }) {
  if (phone) {
    const [existing] = await pool.query(
      'SELECT user_id FROM app_users WHERE phone = ? AND user_id != ? LIMIT 1',
      [phone, userId]
    );
    if (existing.length > 0) {
      const err = new Error('This phone number is already in use by another account');
      err.status = 409;
      throw err;
    }
  }

  const fields = [];
  const values = [];

  if (fullName !== undefined && fullName !== null && fullName !== '') {
    fields.push('full_name = ?');
    values.push(fullName);
  }
  if (phone !== undefined && phone !== null && phone !== '') {
    fields.push('phone = ?');
    values.push(phone);
  }
  if (preferredLanguage !== undefined && preferredLanguage !== null && preferredLanguage !== '') {
    fields.push('preferred_language = ?');
    values.push(preferredLanguage);
  }

  if (fields.length === 0) return; // nothing to update

  values.push(userId);
  await pool.query(
    `UPDATE app_users SET ${fields.join(', ')} WHERE user_id = ?`,
    values
  );
}

module.exports = {
  findUserByEmailOrPhone,
  findUserByEmail,
  findUserById,
  registerPassenger,
  registerDriver,
  registerAdmin,
  loginUser,
  activateAccount,
  updatePassword,
  updateProfile,
  updateAvatar,
};