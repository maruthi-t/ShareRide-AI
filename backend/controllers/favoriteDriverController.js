// backend/controllers/favoriteDriverController.js

const favoriteDriverService = require('../services/favoriteDriverService');

async function listFavorites(req, res, next) {
  try {
    const favorites = await favoriteDriverService.listFavorites(req.user.userId);
    res.status(200).json({ favorites });
  } catch (err) {
    next(err);
  }
}

async function addFavorite(req, res, next) {
  try {
    const { driverUserId } = req.params;
    await favoriteDriverService.addFavorite(req.user.userId, driverUserId);
    res.status(201).json({ message: 'Driver added to favorites' });
  } catch (err) {
    next(err);
  }
}

async function removeFavorite(req, res, next) {
  try {
    const { driverUserId } = req.params;
    await favoriteDriverService.removeFavorite(req.user.userId, driverUserId);
    res.status(200).json({ message: 'Driver removed from favorites' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listFavorites, addFavorite, removeFavorite };
