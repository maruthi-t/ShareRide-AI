// backend/routes/anomalyRoutes.js
// All routes here are ADMIN-only - fraud review is never exposed to
// passengers/drivers.

const express = require('express');
const router = express.Router();
const anomalyController = require('../controllers/anomalyController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.post('/scan', verifyToken, requireRole('ADMIN'), anomalyController.scan);
router.get('/alerts', verifyToken, requireRole('ADMIN'), anomalyController.listAlerts);
router.patch('/alerts/:id/review', verifyToken, requireRole('ADMIN'), anomalyController.reviewAlert);

module.exports = router;