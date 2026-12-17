// backend/routes/favoriteDriverRoutes.js

const express = require('express');
const router = express.Router();
const favoriteDriverController = require('../controllers/favoriteDriverController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.get('/', verifyToken, requireRole('PASSENGER'), favoriteDriverController.listFavorites);
router.post('/:driverUserId', verifyToken, requireRole('PASSENGER'), favoriteDriverController.addFavorite);
router.delete('/:driverUserId', verifyToken, requireRole('PASSENGER'), favoriteDriverController.removeFavorite);

module.exports = router;
