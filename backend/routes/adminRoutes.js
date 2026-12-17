// backend/routes/adminRoutes.js
// All routes here are ADMIN-only.

const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.get('/drivers/summary', verifyToken, requireRole('ADMIN'), adminController.getVerificationSummary);
router.get('/drivers/pending', verifyToken, requireRole('ADMIN'), adminController.listPendingDrivers);
router.get('/drivers/:driverId', verifyToken, requireRole('ADMIN'), adminController.getDriverDetails);
router.patch('/drivers/documents/:documentId/review', verifyToken, requireRole('ADMIN'), adminController.reviewDocument);
router.patch('/drivers/:driverId/verification', verifyToken, requireRole('ADMIN'), adminController.updateDriverVerification);
router.patch('/drivers/:driverId/suspend', verifyToken, requireRole('ADMIN'), adminController.suspendDriver);
router.patch('/drivers/:driverId/reactivate', verifyToken, requireRole('ADMIN'), adminController.reactivateDriver);
router.patch('/vehicles/:vehicleId/review', verifyToken, requireRole('ADMIN'), adminController.reviewVehicle);

router.get('/safety/sos-alerts', verifyToken, requireRole('ADMIN'), adminController.listSOSAlerts);
router.patch('/safety/sos-alerts/:id', verifyToken, requireRole('ADMIN'), adminController.updateSOSAlert);

router.get('/complaints', verifyToken, requireRole('ADMIN'), adminController.listComplaints);
router.patch('/complaints/:id', verifyToken, requireRole('ADMIN'), adminController.updateComplaint);

router.get('/documents/expiring', verifyToken, requireRole('ADMIN'), adminController.listExpiringDocuments);
router.post('/documents/scan-expiring', verifyToken, requireRole('ADMIN'), adminController.scanExpiringDocuments);

router.get('/users/summary', verifyToken, requireRole('ADMIN'), adminController.getUserCounts);
router.post('/users/invite-admin', verifyToken, requireRole('ADMIN'), adminController.inviteAdmin);
router.get('/users', verifyToken, requireRole('ADMIN'), adminController.listUsers);
router.patch('/users/:userId/toggle-active', verifyToken, requireRole('ADMIN'), adminController.toggleUserActive);

router.get('/rides', verifyToken, requireRole('ADMIN'), adminController.listRides);
router.get('/matching-stats', verifyToken, requireRole('ADMIN'), adminController.getMatchingStats);

router.get('/payments', verifyToken, requireRole('ADMIN'), adminController.listPayments);

router.get('/analytics/overview', verifyToken, requireRole('ADMIN'), adminController.getAnalyticsOverview);

router.get('/activity-log', verifyToken, requireRole('ADMIN'), adminController.getActivityLog);
router.post('/broadcast', verifyToken, requireRole('ADMIN'), adminController.sendBroadcast);

module.exports = router;