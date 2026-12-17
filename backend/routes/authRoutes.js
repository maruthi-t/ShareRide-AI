// backend/routes/authRoutes.js

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { loginRateLimiter } = require('../middleware/rateLimiter');
const upload = require('../middleware/upload');

router.post('/register/passenger', authController.registerPassenger);
router.post('/register/driver', authController.registerDriver);
router.post('/admin-setup', loginRateLimiter, authController.adminSetup);
router.post('/login', loginRateLimiter, authController.login);

// Protected - requires "Authorization: Bearer <token>" header
router.get('/me', verifyToken, authController.getMyProfile);
router.patch('/profile', verifyToken, authController.updateProfile);
router.post('/avatar', verifyToken, upload.uploadAvatar.single('avatar'), authController.uploadAvatar);

module.exports = router;