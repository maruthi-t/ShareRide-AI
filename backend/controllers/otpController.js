// backend/controllers/otpController.js

const otpService = require('../services/otpService');
const authService = require('../services/authService');
const notificationService = require('../services/notificationService');
const { pool } = require('../config/db');

// ------------------------------------------------------------------
// POST /api/otp/verify-registration
// Body: { email, otp, purpose } purpose = PASSENGER_REGISTRATION | DRIVER_REGISTRATION
// ------------------------------------------------------------------
async function verifyRegistrationOTP(req, res, next) {
  try {
    const { email, otp, purpose } = req.body;

    if (!email || !otp || !purpose) {
      return res.status(400).json({ error: 'email, otp and purpose are required' });
    }
    if (!['PASSENGER_REGISTRATION', 'DRIVER_REGISTRATION'].includes(purpose)) {
      return res.status(400).json({ error: 'Invalid purpose for this endpoint' });
    }

    const { userId } = await otpService.verifyOTP(email, otp, purpose);
    await authService.activateAccount(userId);

    if (purpose === 'DRIVER_REGISTRATION') {
      const [[newDriver]] = await pool.query(
        'SELECT full_name, email FROM app_users WHERE user_id = ?', [userId]
      );
      await notificationService.notifyAdmins(
        'NEW_DRIVER_REGISTRATION',
        'New driver registration',
        `${newDriver?.full_name || 'A new driver'} (${newDriver?.email || email}) has registered and verified their email. Documents are pending upload.`
      );
    }

    res.status(200).json({ message: 'Email verified successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/otp/resend
// Body: { email, purpose }
// Re-sends an OTP for any purpose, subject to cooldown (enforced in service).
// Looks up userId from app_users so the OTP record stays linked.
// ------------------------------------------------------------------
async function resendOTP(req, res, next) {
  try {
    const { email, purpose } = req.body;
    if (!email || !purpose) {
      return res.status(400).json({ error: 'email and purpose are required' });
    }

    const user = await authService.findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'No account found with this email' });
    }

    const result = await otpService.generateAndSendOTP(email, purpose, user.user_id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/otp/forgot-password/request
// Body: { email }
// Sends a FORGOT_PASSWORD OTP if the email exists.
// Always returns a generic success message (does not reveal whether
// the email exists, to avoid leaking which emails are registered).
// ------------------------------------------------------------------
async function requestPasswordResetOTP(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'email is required' });
    }

    const user = await authService.findUserByEmail(email);
    if (user) {
      await otpService.generateAndSendOTP(email, 'FORGOT_PASSWORD', user.user_id);
    }

    res.status(200).json({
      message: 'If an account exists with this email, an OTP has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/otp/forgot-password/verify
// Body: { email, otp }
// Verifies the OTP and issues a short-lived reset token.
// ------------------------------------------------------------------
async function verifyPasswordResetOTP(req, res, next) {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ error: 'email and otp are required' });
    }

    const { userId } = await otpService.verifyOTP(email, otp, 'FORGOT_PASSWORD');
    const resetToken = await otpService.issuePasswordResetToken(userId);

    res.status(200).json({
      message: 'OTP verified. Use this token to set your new password within 15 minutes.',
      resetToken,
      userId,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/otp/forgot-password/reset
// Body: { userId, resetToken, newPassword, confirmPassword }
// ------------------------------------------------------------------
async function resetPassword(req, res, next) {
  try {
    const { userId, resetToken, newPassword, confirmPassword } = req.body;

    if (!userId || !resetToken || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    await otpService.verifyPasswordResetToken(userId, resetToken);
    await authService.updatePassword(userId, newPassword);

    res.status(200).json({ message: 'Password reset successful. Please log in with your new password.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  verifyRegistrationOTP,
  resendOTP,
  requestPasswordResetOTP,
  verifyPasswordResetOTP,
  resetPassword,
};