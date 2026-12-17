// backend/routes/matchRoutes.js

const express = require('express');
const router = express.Router();
const matchController = require('../controllers/matchController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/calculate', verifyToken, matchController.calculateMatch);

module.exports = router;