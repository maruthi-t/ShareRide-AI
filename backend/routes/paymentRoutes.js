// backend/routes/paymentRoutes.js

const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.post('/ride/:rideId/order', verifyToken, requireRole('PASSENGER'), paymentController.createOrder);
router.post('/ride/:rideId/verify', verifyToken, requireRole('PASSENGER'), paymentController.verifyPayment);
router.get('/ride/:rideId', verifyToken, paymentController.getStatus);

module.exports = router;
