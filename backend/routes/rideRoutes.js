// backend/routes/rideRoutes.js
//
// IMPORTANT: Express matches routes top-to-bottom. '/my' and '/available'
// MUST be declared before '/:rideId', or Express will interpret "my"/
// "available" as a rideId value and route to the wrong handler.

const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.post('/', verifyToken, requireRole('PASSENGER'), rideController.createRide);
router.get('/my', verifyToken, rideController.myRides);
router.get('/available', verifyToken, requireRole('DRIVER'), rideController.availableRides);

// Co-passenger requests (declared before '/:rideId' for the same reason as above).
router.get('/match-requests/incoming', verifyToken, requireRole('PASSENGER'), rideController.incomingMatchRequests);
router.post('/match-requests/:matchId/accept', verifyToken, requireRole('PASSENGER'), rideController.respondToMatchRequest('accept'));
router.post('/match-requests/:matchId/decline', verifyToken, requireRole('PASSENGER'), rideController.respondToMatchRequest('decline'));

router.get('/:rideId', verifyToken, rideController.getRide);
router.get('/:rideId/matches', verifyToken, rideController.getMatches);
router.get('/:rideId/trip', verifyToken, rideController.getTrip);
router.post('/:rideId/request-match/:matchId', verifyToken, requireRole('PASSENGER'), rideController.requestMatch);
router.post('/:rideId/cancel-match-request', verifyToken, requireRole('PASSENGER'), rideController.cancelMatchRequest);
router.post('/:rideId/passengers/:passengerId/paid', verifyToken, requireRole('DRIVER'), rideController.markPassengerPaid);
router.post('/:rideId/accept', verifyToken, requireRole('DRIVER'), rideController.acceptRide);
router.patch('/:rideId/status', verifyToken, requireRole('DRIVER'), rideController.updateStatus);
router.post('/:rideId/cancel', verifyToken, rideController.cancelRide);

module.exports = router;