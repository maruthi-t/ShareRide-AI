// backend/controllers/scheduledRideController.js

const scheduledRideService = require('../services/scheduledRideService');

async function create(req, res, next) {
  try {
    const { pickup, destination, vehicleType, rideType, scheduledDate, scheduledTime } = req.body;

    if (!pickup || !destination || !vehicleType || !rideType || !scheduledDate || !scheduledTime) {
      return res.status(400).json({ error: 'pickup, destination, vehicleType, rideType, scheduledDate, and scheduledTime are all required' });
    }

    const result = await scheduledRideService.createScheduledRide(req.user.userId, {
      pickup, destination, vehicleType, rideType, scheduledDate, scheduledTime,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function myScheduledRides(req, res, next) {
  try {
    const scheduledRides = await scheduledRideService.listMyScheduledRides(req.user.userId);
    res.status(200).json({ scheduledRides });
  } catch (err) {
    next(err);
  }
}

async function cancel(req, res, next) {
  try {
    await scheduledRideService.cancelScheduledRide(req.params.id, req.user.userId);
    res.status(200).json({ message: 'Scheduled ride cancelled' });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, myScheduledRides, cancel };