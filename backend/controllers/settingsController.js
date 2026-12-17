// backend/controllers/settingsController.js

const settingsService = require('../services/settingsService');

// GET /api/settings
async function getSettings(req, res, next) {
  try {
    const settings = await settingsService.getSettings(req.user.userId);
    res.status(200).json({ settings });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/settings
// Body: any subset of { notifyRideUpdates, notifySafetyAlerts, notifyPromotions, shareLiveLocation, showRatingToOthers }
async function updateSettings(req, res, next) {
  try {
    const settings = await settingsService.updateSettings(req.user.userId, req.body || {});
    res.status(200).json({ settings });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSettings, updateSettings };
