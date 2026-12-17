// backend/services/couponService.js
//
// Validates and applies coupon codes at booking time. Every rule is
// enforced here, not on the frontend, since the frontend is only a
// preview - the real check (and the real discount actually charged)
// happens when the ride is created.

const { pool } = require('../config/db');

function badRequest(msg) { const e = new Error(msg); e.status = 400; return e; }

// ------------------------------------------------------------------
// Validates a coupon code for a given user and fare amount, and
// returns the discount that WOULD be applied - does not redeem it.
// Used both for the "Apply" preview button and internally by
// applyCouponToRide() right before actually booking.
// ------------------------------------------------------------------
async function validateCoupon(code, userId, fareAmount) {
  const [[coupon]] = await pool.query(
    `SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1`,
    [code.trim().toUpperCase()]
  );
  if (!coupon) throw badRequest('This coupon code is not valid');

  const now = new Date();
  if (coupon.valid_from && new Date(coupon.valid_from) > now) {
    throw badRequest('This coupon is not active yet');
  }
  if (coupon.valid_until && new Date(coupon.valid_until) < now) {
    throw badRequest('This coupon has expired');
  }
  if (fareAmount < parseFloat(coupon.min_fare_amount)) {
    throw badRequest(`This coupon requires a minimum fare of ₹${coupon.min_fare_amount}`);
  }

  if (coupon.is_first_ride_only) {
    const [[rideCount]] = await pool.query(
      `SELECT COUNT(*) AS c FROM rides r
       JOIN passengers p ON p.passenger_id = r.passenger_id
       WHERE p.user_id = ?`,
      [userId]
    );
    if (Number(rideCount.c) > 0) {
      throw badRequest('This coupon is only valid on your first ride');
    }
  }

  const [[userUsage]] = await pool.query(
    `SELECT COUNT(*) AS c FROM coupon_redemptions WHERE coupon_id = ? AND user_id = ?`,
    [coupon.coupon_id, userId]
  );
  if (Number(userUsage.c) >= coupon.usage_limit_per_user) {
    throw badRequest("You've already used this coupon the maximum number of times");
  }

  if (coupon.total_usage_limit != null) {
    const [[totalUsage]] = await pool.query(
      `SELECT COUNT(*) AS c FROM coupon_redemptions WHERE coupon_id = ?`,
      [coupon.coupon_id]
    );
    if (Number(totalUsage.c) >= coupon.total_usage_limit) {
      throw badRequest('This coupon has reached its usage limit');
    }
  }

  let discount = coupon.discount_type === 'PERCENTAGE'
    ? fareAmount * (parseFloat(coupon.discount_value) / 100)
    : parseFloat(coupon.discount_value);

  if (coupon.max_discount_amount != null) {
    discount = Math.min(discount, parseFloat(coupon.max_discount_amount));
  }
  discount = Math.min(discount, fareAmount); // never discount below zero
  discount = Math.round(discount * 100) / 100;

  return {
    couponId: coupon.coupon_id,
    code: coupon.code,
    description: coupon.description,
    discountAmount: discount,
    finalFare: Math.round((fareAmount - discount) * 100) / 100,
  };
}

// ------------------------------------------------------------------
// Records that a coupon was actually used on a ride. Called only
// after the ride is successfully created (see rideService.createRide).
// ------------------------------------------------------------------
async function recordRedemption(couponId, userId, rideId, discountAmount) {
  await pool.query(
    `INSERT INTO coupon_redemptions (coupon_id, user_id, ride_id, discount_applied) VALUES (?, ?, ?, ?)`,
    [couponId, userId, rideId, discountAmount]
  );
}

// ------------------------------------------------------------------
// Lists active offers a user could currently use - shown as an
// "Offers" list in the booking UI. Doesn't check fare/first-ride
// eligibility here (that's checked at validate/apply time); this is
// just "what's currently running".
// ------------------------------------------------------------------
async function listActiveOffers() {
  const [rows] = await pool.query(
    `SELECT code, description, discount_type, discount_value, max_discount_amount, min_fare_amount, is_first_ride_only
     FROM coupons
     WHERE is_active = 1
       AND (valid_from IS NULL OR valid_from <= NOW())
       AND (valid_until IS NULL OR valid_until >= NOW())
     ORDER BY is_first_ride_only DESC, created_at DESC`
  );
  return rows;
}

module.exports = { validateCoupon, recordRedemption, listActiveOffers };