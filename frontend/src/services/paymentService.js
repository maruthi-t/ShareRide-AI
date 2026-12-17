// frontend/src/services/paymentService.js
// Wraps /api/payments/* - real Razorpay order creation and verification.

import api from './api.js';

export async function createPaymentOrder(rideId) {
  const res = await api.post(`/payments/ride/${rideId}/order`);
  return res.data; // { orderId, amount, currency, keyId }
}

export async function verifyPayment(rideId, razorpayResponse) {
  const res = await api.post(`/payments/ride/${rideId}/verify`, razorpayResponse);
  return res.data;
}

export async function getPaymentStatus(rideId) {
  const res = await api.get(`/payments/ride/${rideId}`);
  return res.data.payment;
}
