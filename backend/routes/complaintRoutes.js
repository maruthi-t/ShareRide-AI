// backend/routes/complaintRoutes.js

const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaintController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/', verifyToken, complaintController.fileComplaint);
router.get('/my', verifyToken, complaintController.myComplaints);

module.exports = router;