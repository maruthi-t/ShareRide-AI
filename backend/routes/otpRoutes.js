// backend/routes/otpRoutes.js

const express = require('express');
const router = express.Router();
const otpController = require('../controllers/otpController');

router.post('/verify-registration', otpController.verifyRegistrationOTP);
router.post('/resend', otpController.resendOTP);
router.post('/forgot-password/request', otpController.requestPasswordResetOTP);
router.post('/forgot-password/verify', otpController.verifyPasswordResetOTP);
router.post('/forgot-password/reset', otpController.resetPassword);

module.exports = router;