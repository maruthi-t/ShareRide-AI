// backend/controllers/paymentController.js

const { pool } = require('../config/db');
const paymentService = require('../services/paymentService');

async function resolvePassengerId(userId) {
  const [[row]] = await pool.query('SELECT passenger_id FROM passengers WHERE user_id = ?', [userId]);
  return row ? row.passenger_id : null;
}

// POST /api/payments/ride/:rideId/order
async function createOrder(req, res, next) {
  try {
    const passengerId = await resolvePassengerId(req.user.userId);
    if (!passengerId) return res.status(404).json({ error: 'Passenger profile not found' });
    const order = await paymentService.createOrderForRide(req.params.rideId, passengerId);
    res.status(201).json(order);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

// POST /api/payments/ride/:rideId/verify
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
async function verifyPayment(req, res, next) {
  try {
    const result = await paymentService.verifyPayment(req.params.rideId, req.body);
    res.status(200).json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

// GET /api/payments/ride/:rideId
async function getStatus(req, res, next) {
  try {
    const payment = await paymentService.getPaymentStatus(req.params.rideId);
    res.status(200).json({ payment });
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrder, verifyPayment, getStatus };
