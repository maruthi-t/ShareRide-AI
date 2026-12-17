// backend/controllers/safetyController.js

const safetyService = require('../services/safetyService');

async function addContact(req, res, next) {
  try {
    const { contactName, contactPhone, contactEmail, relationship } = req.body;
    if (!contactName || !contactPhone) {
      return res.status(400).json({ error: 'contactName and contactPhone are required' });
    }
    const result = await safetyService.addEmergencyContact(req.user.userId, {
      contactName, contactPhone, contactEmail, relationship,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function listContacts(req, res, next) {
  try {
    const contacts = await safetyService.listEmergencyContacts(req.user.userId);
    res.status(200).json({ contacts });
  } catch (err) {
    next(err);
  }
}

async function deleteContact(req, res, next) {
  try {
    await safetyService.deleteEmergencyContact(req.params.id, req.user.userId);
    res.status(200).json({ message: 'Emergency contact removed' });
  } catch (err) {
    next(err);
  }
}

// POST /api/safety/sos - Body: { rideId?, latitude, longitude }
async function sos(req, res, next) {
  try {
    const { rideId, latitude, longitude } = req.body;
    const result = await safetyService.triggerSOS(req.user.userId, { rideId, latitude, longitude });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function rideSafetyInfo(req, res, next) {
  try {
    const info = await safetyService.getRideSafetyInfo(req.params.rideId);
    res.status(200).json({ info });
  } catch (err) {
    next(err);
  }
}

async function createShareLink(req, res, next) {
  try {
    const shareToken = safetyService.generateShareToken(req.params.rideId);
    res.status(200).json({ shareToken, expiresIn: '6 hours' });
  } catch (err) {
    next(err);
  }
}

// Public - no login required - for family/friends without an account
async function publicShareView(req, res, next) {
  try {
    const info = await safetyService.getPublicRideShareInfo(req.params.token);
    res.status(200).json(info);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  addContact, listContacts, deleteContact,
  sos, rideSafetyInfo, createShareLink, publicShareView,
};