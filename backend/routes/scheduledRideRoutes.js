// backend/routes/scheduledRideRoutes.js

const express = require('express');
const router = express.Router();
const scheduledRideController = require('../controllers/scheduledRideController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.post('/', verifyToken, requireRole('PASSENGER'), scheduledRideController.create);
router.get('/my', verifyToken, requireRole('PASSENGER'), scheduledRideController.myScheduledRides);
router.delete('/:id', verifyToken, requireRole('PASSENGER'), scheduledRideController.cancel);

module.exports = router;