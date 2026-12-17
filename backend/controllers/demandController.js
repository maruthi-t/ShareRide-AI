// backend/controllers/demandController.js

const demandService = require('../services/demandService');

// Converts JS Date's getDay() (0=Sunday..6=Saturday) to our
// convention used throughout the ML service (0=Monday..6=Sunday).
function toModelDayOfWeek(jsDay) {
  return jsDay === 0 ? 6 : jsDay - 1;
}

// ------------------------------------------------------------------
// GET /api/demand/predict?zoneName=Bus%20Stand&hour=8&dayOfWeek=1
// hour/dayOfWeek are optional - defaults to right now if omitted.
// ------------------------------------------------------------------
async function predictForZone(req, res, next) {
  try {
    const { zoneName } = req.query;
    if (!zoneName) {
      return res.status(400).json({ error: 'zoneName query param is required' });
    }

    const now = new Date();
    const hour = req.query.hour !== undefined ? parseInt(req.query.hour, 10) : now.getHours();
    const dayOfWeek = req.query.dayOfWeek !== undefined
      ? parseInt(req.query.dayOfWeek, 10)
      : toModelDayOfWeek(now.getDay());

    const result = await demandService.predictDemand(zoneName, hour, dayOfWeek);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/demand/recommended
// Powers the driver dashboard "AI Recommended Zone" card - ranks
// every known zone by predicted demand right now (or at a given
// hour/dayOfWeek if the driver wants to plan ahead).
// ------------------------------------------------------------------
async function recommendedZones(req, res, next) {
  try {
    const now = new Date();
    const hour = req.query.hour !== undefined ? parseInt(req.query.hour, 10) : now.getHours();
    const dayOfWeek = req.query.dayOfWeek !== undefined
      ? parseInt(req.query.dayOfWeek, 10)
      : toModelDayOfWeek(now.getDay());

    const zones = await demandService.predictAllZones(hour, dayOfWeek);
    res.status(200).json({ hour, dayOfWeek, zones });
  } catch (err) {
    next(err);
  }
}

module.exports = { predictForZone, recommendedZones };