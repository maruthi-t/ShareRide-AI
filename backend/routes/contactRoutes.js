// backend/routes/contactRoutes.js

const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');

// Public - no login required, this is the marketing site's contact form.
router.post('/', contactController.submitContactForm);

module.exports = router;
