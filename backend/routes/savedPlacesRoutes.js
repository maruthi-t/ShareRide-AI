// backend/routes/savedPlacesRoutes.js

const express = require('express');
const router = express.Router();
const savedPlacesController = require('../controllers/savedPlacesController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/', verifyToken, savedPlacesController.listSavedPlaces);
router.post('/', verifyToken, savedPlacesController.addSavedPlace);
router.delete('/:placeId', verifyToken, savedPlacesController.deleteSavedPlace);

module.exports = router;
