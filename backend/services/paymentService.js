// backend/services/paymentService.js
//
// Real Razorpay integration for passengers paying their ride fare
// in-app (as opposed to the driver's UPI QR code, which is a
// separate, still-valid option for paying the driver directly).
//
// HOW THIS IS "REAL": order creation, checkout, and signature
// verification all go through Razorpay's actual API - this is not a
// simulation. What makes it safe to run without a live business
// account is Razorpay's TEST MODE: test API keys (from a free
// Razorpay signup, no KYC required) behave identically to live keys
// from the code's perspective, but any "payment" made with them uses
// Razorpay's published test card/UPI numbers and never touches a
// real bank account on either side. Switching to LIVE keys later
// requires Razorpay business KYC - a decision for the project owner,
// not something this code can or should silently do.

const crypto = require('crypto');
const Razorpay = require('razorpay');
const { pool } = require('../config/db');
require('dotenv').config();

let razorpayClient = null;
function getClient() {
  if (razorpayClient) return razorpayClient;
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    const err = new Error('Payment gateway is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env');
    err.statusCode = 503;
    throw err;
  }
  razorpayClient = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  return razorpayClient;
}

async function getRideFareAmount(rideId) {
  const [[row]] = await pool.query(
    `SELECT r.ride_type, fc.final_fare, fc.normal_estimated_fare, fc.shared_estimated_fare
     FROM rides r JOIN fare_calculations fc ON fc.ride_id = r.ride_id
     WHERE r.ride_id = ?`,
    [rideId]
  );
  if (!row) {
    const err = new Error('No fare found for this ride');
    err.statusCode = 404;
    throw err;
  }
  const amount = row.final_fare != null
    ? Number(row.final_fare)
    : Number(row.ride_type === 'SHARED' ? row.shared_estimated_fare : row.normal_estimated_fare);
  return amount;
}

// Creates (or reuses a still-pending) Razorpay order for this ride's
// fare, and a matching `payments` row so the ride has exactly one
// order in flight at a time.
async function createOrderForRide(rideId, passengerId) {
  const amount = await getRideFareAmount(rideId);
  if (!amount || amount <= 0) {
    const err = new Error('This ride has no payable fare amount');
    err.statusCode = 400;
    throw err;
  }

  const [[existing]] = await pool.query(
    `SELECT * FROM payments WHERE ride_id = ? AND status = 'PENDING' AND gateway_order_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`,
    [rideId]
  );
  if (existing) {
    return {
      orderId: existing.gateway_order_id,
      amount: Math.round(Number(existing.amount) * 100),
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID,
    };
  }

  const client = getClient();
  const order = await client.orders.create({
    amount: Math.round(amount * 100), // paise
    currency: 'INR',
    receipt: `ride_${rideId}`,
    notes: { rideId: String(rideId) },
  });

  await pool.query(
    `INSERT INTO payments (ride_id, passenger_id, amount, payment_method, status, gateway_order_id)
     VALUES (?, ?, ?, 'RAZORPAY', 'PENDING', ?)`,
    [rideId, passengerId, amount, order.id]
  );

  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID };
}

// Verifies the HMAC-SHA256 signature Razorpay's checkout returns
// after a successful payment - this is the real, cryptographic proof
// that the payment happened and wasn't spoofed by the client.
async function verifyPayment(rideId, { razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    const err = new Error('Missing payment verification fields');
    err.statusCode = 400;
    throw err;
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const isValid = expectedSignature === razorpay_signature;

  const [result] = await pool.query(
    `UPDATE payments SET status = ?, gateway_payment_id = ?, gateway_signature = ?
     WHERE ride_id = ? AND gateway_order_id = ?`,
    [isValid ? 'SUCCESS' : 'FAILED', razorpay_payment_id, razorpay_signature, rideId, razorpay_order_id]
  );

  if (result.affectedRows === 0) {
    const err = new Error('No matching payment order found for this ride');
    err.statusCode = 404;
    throw err;
  }

  if (!isValid) {
    const err = new Error('Payment signature verification failed');
    err.statusCode = 400;
    throw err;
  }

  return { verified: true };
}

async function getPaymentStatus(rideId) {
  const [[payment]] = await pool.query(
    `SELECT status, amount, payment_method, gateway_payment_id FROM payments
     WHERE ride_id = ? ORDER BY created_at DESC LIMIT 1`,
    [rideId]
  );
  return payment || null;
}

module.exports = { createOrderForRide, verifyPayment, getPaymentStatus };
