// backend/controllers/fareController.js

const fareService = require('../services/fareService');
const groqService = require('../services/groqService');

// ------------------------------------------------------------------
// POST /api/fare/estimate
// Body: { pickupLat, pickupLng, destLat, destLng, vehicleType }
// Returns real distance/time-based fare with normal vs shared pricing.
// ------------------------------------------------------------------
async function estimate(req, res, next) {
  try {
    const { pickupLat, pickupLng, destLat, destLng, vehicleType } = req.body;

    const required = { pickupLat, pickupLng, destLat, destLng, vehicleType };
    const missing = Object.entries(required).filter(([, v]) => v === undefined || v === null);
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Missing required fields: ${missing.map(([k]) => k).join(', ')}`,
      });
    }

    const result = await fareService.estimateFare({
      pickupLat, pickupLng, destLat, destLng, vehicleType,
    });

    if (req.query.explain === 'true') {
      try {
        result.aiExplanation = await groqService.explainFare(result, req.body.language || 'en');
      } catch (explainErr) {
        result.aiExplanation = null;
        result.aiExplanationError = explainErr.message;
      }
    }

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { estimate };