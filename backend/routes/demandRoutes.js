// backend/routes/demandRoutes.js

const express = require('express');
const router = express.Router();
const demandController = require('../controllers/demandController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/predict', verifyToken, demandController.predictForZone);
router.get('/recommended', verifyToken, demandController.recommendedZones);

module.exports = router;