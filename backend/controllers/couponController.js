// backend/controllers/couponController.js

const couponService = require('../services/couponService');

// ------------------------------------------------------------------
// POST /api/coupons/validate
// Body: { code, fareAmount }
// Preview-only - does not redeem the coupon. Used by the frontend to
// show the discounted fare before the passenger actually books.
// ------------------------------------------------------------------
async function validateCoupon(req, res, next) {
  try {
    const { code, fareAmount } = req.body;
    if (!code || fareAmount == null) {
      return res.status(400).json({ error: 'code and fareAmount are required' });
    }
    const result = await couponService.validateCoupon(code, req.user.userId, Number(fareAmount));
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/coupons/offers
// ------------------------------------------------------------------
async function listOffers(req, res, next) {
  try {
    const offers = await couponService.listActiveOffers();
    res.status(200).json({ offers });
  } catch (err) {
    next(err);
  }
}

module.exports = { validateCoupon, listOffers };