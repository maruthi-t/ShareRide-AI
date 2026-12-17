// backend/routes/infoRoutes.js

const express = require('express');
const router = express.Router();
const infoController = require('../controllers/infoController');

router.get('/insurance-safety', infoController.getInsuranceSafetyInfo);

module.exports = router;