// backend/controllers/mapController.js

const mapService = require('../services/mapService');

// ------------------------------------------------------------------
// GET /api/maps/search?q=MG+Road+Bengaluru
// Used by: pickup/destination search boxes (autocomplete-style).
// Frontend should debounce keystrokes (~400ms) before calling this.
// ------------------------------------------------------------------
async function search(req, res, next) {
  try {
    const { q } = req.query;

    if (!q || q.trim().length < 3) {
      return res.status(400).json({ error: 'Search query must be at least 3 characters' });
    }

    const results = await mapService.geocodeAddress(q.trim());
    res.status(200).json({ results });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/maps/reverse?lat=12.9716&lng=77.5946
// Used by: "Use current location" - browser GPS gives coordinates,
// this turns them into a readable address to display to the user.
// ------------------------------------------------------------------
async function reverse(req, res, next) {
  try {
    const { lat, lng } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({ error: 'lat and lng query params are required' });
    }
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return res.status(400).json({ error: 'lat and lng must be valid numbers' });
    }

    const result = await mapService.reverseGeocode(latitude, longitude);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/maps/route
// Body: { originLat, originLng, destLat, destLng }
// Used by: showing distance/time/route line once pickup + destination
// are both chosen, and by fareService for real distance-based pricing.
// ------------------------------------------------------------------
async function route(req, res, next) {
  try {
    const { originLat, originLng, destLat, destLng } = req.body;

    const coords = { originLat, originLng, destLat, destLng };
    const missing = Object.entries(coords).filter(([, v]) => v === undefined || v === null);
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Missing required fields: ${missing.map(([k]) => k).join(', ')}`,
      });
    }

    const result = await mapService.getRoute(originLat, originLng, destLat, destLng);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { search, reverse, route };