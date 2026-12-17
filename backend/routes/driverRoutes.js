// backend/routes/driverRoutes.js

const express = require('express');
const router = express.Router();
const driverController = require('../controllers/driverController');
const walletController = require('../controllers/walletController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');

// IMPORTANT: verifyToken must run BEFORE upload.single() - the upload
// middleware's filename function reads req.user, which only exists
// after verifyToken has run.
router.post(
  '/documents',
  verifyToken,
  requireRole('DRIVER'),
  upload.single('document'),
  driverController.uploadDocument
);
router.get('/documents', verifyToken, requireRole('DRIVER'), driverController.getMyDocuments);
router.post('/appeal', verifyToken, requireRole('DRIVER'), driverController.submitAppeal);

router.get('/summary', verifyToken, requireRole('DRIVER'), driverController.getMySummary);
router.post('/online', verifyToken, requireRole('DRIVER'), driverController.setOnlineStatus);
router.get('/wallet', verifyToken, requireRole('DRIVER'), walletController.getWallet);
router.post('/wallet/withdraw', verifyToken, requireRole('DRIVER'), walletController.requestWithdrawal);
router.patch('/location', verifyToken, requireRole('DRIVER'), driverController.updateLocation);
router.post(
  '/vehicle-photo',
  verifyToken,
  requireRole('DRIVER'),
  upload.uploadVehiclePhoto.single('photo'),
  driverController.uploadVehiclePhoto
);

module.exports = router;