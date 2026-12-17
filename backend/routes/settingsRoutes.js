// backend/routes/settingsRoutes.js

const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/', verifyToken, settingsController.getSettings);
router.patch('/', verifyToken, settingsController.updateSettings);

module.exports = router;
