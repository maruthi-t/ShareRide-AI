// frontend/src/services/couponService.js
// Wraps /api/coupons endpoints.

import api from './api.js';

export async function validateCoupon(code, fareAmount) {
  const res = await api.post('/coupons/validate', { code, fareAmount });
  return res.data; // { couponId, code, description, discountAmount, finalFare }
}

export async function listOffers() {
  const res = await api.get('/coupons/offers');
  return res.data.offers;
}