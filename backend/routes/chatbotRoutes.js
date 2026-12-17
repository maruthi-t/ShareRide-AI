// backend/routes/chatbotRoutes.js

const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');
const { optionalVerifyToken } = require('../middleware/authMiddleware');

router.post('/message', optionalVerifyToken, chatbotController.sendMessage);
router.get('/history', optionalVerifyToken, chatbotController.getHistory);

module.exports = router;