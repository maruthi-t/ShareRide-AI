// backend/services/otpService.js
// Handles: generating OTPs, hashing them before storage, sending them via
// email, verifying user-submitted OTPs, attempt limiting, and resend cooldown.

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { pool } = require('../config/db');
const { generateOTP } = require('../utils/generateOTP');
const { sendOTPEmail } = require('./emailService');

const SALT_ROUNDS = 10;
const OTP_EXPIRY_MINUTES = parseInt(process.env.OTP_EXPIRY_MINUTES || '10', 10);
const OTP_MAX_ATTEMPTS = parseInt(process.env.OTP_MAX_ATTEMPTS || '5', 10);
const RESEND_COOLDOWN_SECONDS = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '60', 10);

const VALID_PURPOSES = [
  'PASSENGER_REGISTRATION',
  'DRIVER_REGISTRATION',
  'FORGOT_PASSWORD',
  'EMAIL_VERIFICATION',
];

// ------------------------------------------------------------------
// Generate a new OTP, hash it, store it, and email it to the user.
// userId is optional (registration OTPs are sent before the account
// technically needs one, but here accounts already exist by the time
// we call this, so userId is always available in our flow).
// ------------------------------------------------------------------
async function generateAndSendOTP(email, purpose, userId = null) {
  if (!VALID_PURPOSES.includes(purpose)) {
    const err = new Error('Invalid OTP purpose');
    err.status = 400;
    throw err;
  }

  // Enforce resend cooldown - look at the most recent OTP for this email+purpose
  const [recent] = await pool.query(
    `SELECT created_at FROM otp_codes
     WHERE email = ? AND purpose = ?
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose]
  );
  if (recent.length > 0) {
    const secondsSinceLast = (Date.now() - new Date(recent[0].created_at).getTime()) / 1000;
    if (secondsSinceLast < RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = Math.ceil(RESEND_COOLDOWN_SECONDS - secondsSinceLast);
      const err = new Error(`Please wait ${waitSeconds}s before requesting another OTP`);
      err.status = 429;
      throw err;
    }
  }

  const otp = generateOTP();
  const otpHash = await bcrypt.hash(otp, SALT_ROUNDS);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_codes (user_id, email, otp_hash, purpose, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, email, otpHash, purpose, expiresAt]
  );

  await sendOTPEmail(email, otp, purpose);

  return { message: 'OTP sent successfully', expiresInMinutes: OTP_EXPIRY_MINUTES };
}

// ------------------------------------------------------------------
// Verify a user-submitted OTP against the latest unused, unexpired
// OTP on file for that email+purpose. Enforces max attempt limit.
// ------------------------------------------------------------------
async function verifyOTP(email, submittedOtp, purpose) {
  const [rows] = await pool.query(
    `SELECT * FROM otp_codes
     WHERE email = ? AND purpose = ? AND is_used = 0
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose]
  );

  if (rows.length === 0) {
    const err = new Error('No pending OTP found. Please request a new one.');
    err.status = 400;
    throw err;
  }

  const otpRecord = rows[0];

  if (new Date(otpRecord.expires_at) < new Date()) {
    const err = new Error('OTP has expired. Please request a new one.');
    err.status = 400;
    throw err;
  }

  if (otpRecord.attempts_made >= otpRecord.max_attempts) {
    const err = new Error('Maximum verification attempts exceeded. Please request a new OTP.');
    err.status = 429;
    throw err;
  }

  const isMatch = await bcrypt.compare(submittedOtp, otpRecord.otp_hash);

  if (!isMatch) {
    await pool.query(
      'UPDATE otp_codes SET attempts_made = attempts_made + 1 WHERE otp_id = ?',
      [otpRecord.otp_id]
    );
    const attemptsLeft = otpRecord.max_attempts - (otpRecord.attempts_made + 1);
    const err = new Error(`Incorrect OTP. ${attemptsLeft} attempt(s) remaining.`);
    err.status = 400;
    throw err;
  }

  // Mark this OTP as used so it can never be replayed
  await pool.query('UPDATE otp_codes SET is_used = 1 WHERE otp_id = ?', [otpRecord.otp_id]);

  return { userId: otpRecord.user_id, verified: true };
}

// ------------------------------------------------------------------
// After a successful FORGOT_PASSWORD OTP verification, issue a
// short-lived reset token (separate from the OTP) that the client
// must present to actually change the password. This prevents the
// OTP itself from being replayable for a password change.
// ------------------------------------------------------------------
async function issuePasswordResetToken(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = await bcrypt.hash(rawToken, SALT_ROUNDS);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min validity

  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt]
  );

  return rawToken; // sent to client; only the hash is stored in DB
}

async function verifyPasswordResetToken(userId, rawToken) {
  const [rows] = await pool.query(
    `SELECT * FROM password_reset_tokens
     WHERE user_id = ? AND is_used = 0
     ORDER BY created_at DESC LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    const err = new Error('No password reset request found. Please start over.');
    err.status = 400;
    throw err;
  }

  const record = rows[0];

  if (new Date(record.expires_at) < new Date()) {
    const err = new Error('Reset link expired. Please start over.');
    err.status = 400;
    throw err;
  }

  const isMatch = await bcrypt.compare(rawToken, record.token_hash);
  if (!isMatch) {
    const err = new Error('Invalid reset token');
    err.status = 400;
    throw err;
  }

  await pool.query('UPDATE password_reset_tokens SET is_used = 1 WHERE token_id = ?', [record.token_id]);
  return true;
}

module.exports = {
  generateAndSendOTP,
  verifyOTP,
  issuePasswordResetToken,
  verifyPasswordResetToken,
};