// backend/controllers/complaintController.js

const complaintService = require('../services/complaintService');

// POST /api/complaints - Body: { rideId?, description, category? }
// If category is omitted, Groq classifies it automatically.
async function fileComplaint(req, res, next) {
  try {
    const { rideId, description, category } = req.body;
    if (!description || description.trim().length < 5) {
      return res.status(400).json({ error: 'description is required (min 5 characters)' });
    }
    const result = await complaintService.fileComplaint(req.user.userId, rideId, description, category);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function myComplaints(req, res, next) {
  try {
    const complaints = await complaintService.listMyComplaints(req.user.userId);
    res.status(200).json({ complaints });
  } catch (err) {
    next(err);
  }
}

module.exports = { fileComplaint, myComplaints };