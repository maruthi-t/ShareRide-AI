// backend/routes/mapRoutes.js

const express = require('express');
const router = express.Router();
const mapController = require('../controllers/mapController');
const { mapSearchRateLimiter } = require('../middleware/rateLimiter');

router.get('/search', mapSearchRateLimiter, mapController.search);
router.get('/reverse', mapSearchRateLimiter, mapController.reverse);
router.post('/route', mapController.route);

module.exports = router;