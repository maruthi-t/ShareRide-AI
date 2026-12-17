// backend/controllers/ratingController.js

const ratingService = require('../services/ratingService');
const settingsService = require('../services/settingsService');

// POST /api/ratings - Body: { rideId, ratedUserId, stars, reviewText? }
async function submitRating(req, res, next) {
  try {
    const { rideId, ratedUserId, stars, reviewText } = req.body;
    if (!rideId || !ratedUserId || stars === undefined) {
      return res.status(400).json({ error: 'rideId, ratedUserId, and stars are required' });
    }
    const result = await ratingService.submitRating(rideId, req.user.userId, { ratedUserId, stars, reviewText });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

// GET /api/ratings/my - ratings received by the logged-in user
async function getMyRatings(req, res, next) {
  try {
    const result = await ratingService.getRatingsForUser(req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// GET /api/ratings/user/:userId - shows another user's rating, but only
// if that user has left "Show my rating to others" on in Settings.
async function getUserRatings(req, res, next) {
  try {
    const targetSettings = await settingsService.getSettings(req.params.userId);
    if (!targetSettings.showRatingToOthers) {
      return res.status(200).json({ visible: false, averageRating: null, totalRatings: 0, ratings: [] });
    }
    const result = await ratingService.getRatingsForUser(req.params.userId);
    res.status(200).json({ visible: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { submitRating, getMyRatings, getUserRatings };