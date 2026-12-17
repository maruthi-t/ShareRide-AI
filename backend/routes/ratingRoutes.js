// backend/routes/ratingRoutes.js

const express = require('express');
const router = express.Router();
const ratingController = require('../controllers/ratingController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/', verifyToken, ratingController.submitRating);
router.get('/my', verifyToken, ratingController.getMyRatings);
router.get('/user/:userId', verifyToken, ratingController.getUserRatings);

module.exports = router;