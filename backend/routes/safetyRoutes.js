// backend/routes/safetyRoutes.js

const express = require('express');
const router = express.Router();
const safetyController = require('../controllers/safetyController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/emergency-contacts', verifyToken, safetyController.addContact);
router.get('/emergency-contacts', verifyToken, safetyController.listContacts);
router.delete('/emergency-contacts/:id', verifyToken, safetyController.deleteContact);

router.post('/sos', verifyToken, safetyController.sos);

router.get('/ride/:rideId/info', verifyToken, safetyController.rideSafetyInfo);
router.post('/ride/:rideId/share-link', verifyToken, safetyController.createShareLink);

// Public - no auth - lets family/friends without an account view basic ride info
router.get('/share/:token', safetyController.publicShareView);

module.exports = router;