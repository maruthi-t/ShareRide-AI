// backend/routes/fareRoutes.js

const express = require('express');
const router = express.Router();
const fareController = require('../controllers/fareController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/estimate', verifyToken, fareController.estimate);

module.exports = router;