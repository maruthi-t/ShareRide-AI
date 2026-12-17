// backend/controllers/savedPlacesController.js

const savedPlacesService = require('../services/savedPlacesService');

async function listSavedPlaces(req, res, next) {
  try {
    const places = await savedPlacesService.listSavedPlaces(req.user.userId);
    res.status(200).json({ places });
  } catch (err) {
    next(err);
  }
}

async function addSavedPlace(req, res, next) {
  try {
    const { label, formattedAddress, latitude, longitude } = req.body;
    if (!label || !formattedAddress || latitude == null || longitude == null) {
      return res.status(400).json({ error: 'label, formattedAddress, latitude, and longitude are required' });
    }
    const place = await savedPlacesService.addSavedPlace(req.user.userId, { label, formattedAddress, latitude, longitude });
    res.status(201).json({ place });
  } catch (err) {
    next(err);
  }
}

async function deleteSavedPlace(req, res, next) {
  try {
    await savedPlacesService.deleteSavedPlace(req.user.userId, req.params.placeId);
    res.status(200).json({ message: 'Saved place removed' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listSavedPlaces, addSavedPlace, deleteSavedPlace };
