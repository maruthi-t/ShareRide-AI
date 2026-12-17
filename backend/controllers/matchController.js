// backend/controllers/matchController.js

const matchingService = require('../services/matchingService');
const groqService = require('../services/groqService');

// ------------------------------------------------------------------
// POST /api/matches/calculate
// Body: { rideA: {...}, rideB: {...} }
// Direct test/demo endpoint for the matching engine - lets you verify
// the AI scoring works correctly with real coordinates, independent of
// the full ride-booking flow (which gets wired in during the Ride
// Booking step, and will call matchingService.calculateMatchScore
// automatically whenever a new shared-ride request comes in).
// ------------------------------------------------------------------
async function calculateMatch(req, res, next) {
  try {
    const { rideA, rideB } = req.body;

    if (!rideA || !rideB) {
      return res.status(400).json({ error: 'rideA and rideB are both required' });
    }

    const requiredFields = ['pickupLat', 'pickupLng', 'destLat', 'destLng', 'requestedTimeMinutes'];
    for (const label of ['rideA', 'rideB']) {
      const ride = label === 'rideA' ? rideA : rideB;
      const missing = requiredFields.filter((f) => ride[f] === undefined);
      if (missing.length > 0) {
        return res.status(400).json({ error: `${label} is missing: ${missing.join(', ')}` });
      }
    }

    const result = await matchingService.calculateMatchScore(rideA, rideB);

    // Optional: ?explain=true adds a Groq-generated natural-language
    // explanation on top of the numeric result. Optional because it
    // adds latency/API cost - the numeric score always works without it.
    if (req.query.explain === 'true') {
      try {
        result.aiExplanation = await groqService.explainMatchScore(result, req.body.language || 'en');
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

module.exports = { calculateMatch };