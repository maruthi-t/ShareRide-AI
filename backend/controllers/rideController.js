// backend/controllers/rideController.js

const rideService = require('../services/rideService');

const VALID_VEHICLE_TYPES = ['BIKE', 'AUTO', 'CAR', 'SUV'];
const VALID_RIDE_TYPES = ['NORMAL', 'SHARED'];

// ------------------------------------------------------------------
// POST /api/rides
// Body: { pickup: {lat,lng,address}, destination: {lat,lng,address}, vehicleType, rideType }
// ------------------------------------------------------------------
async function createRide(req, res, next) {
  try {
        const { pickup, destination, vehicleType, rideType, couponCode } = req.body;

    if (!pickup || !destination || !vehicleType || !rideType) {
      return res.status(400).json({ error: 'pickup, destination, vehicleType, and rideType are required' });
    }
    if (!pickup.lat || !pickup.lng || !destination.lat || !destination.lng) {
      return res.status(400).json({ error: 'pickup and destination must each include lat and lng' });
    }
    if (!VALID_VEHICLE_TYPES.includes(vehicleType)) {
      return res.status(400).json({ error: 'Invalid vehicleType' });
    }
    if (!VALID_RIDE_TYPES.includes(rideType)) {
      return res.status(400).json({ error: 'Invalid rideType' });
    }
    // Bike carries one passenger, so it can only be booked as a normal ride.
    // Enforced here (not just in the UI) so it can't be bypassed.
    if (vehicleType === 'BIKE' && rideType === 'SHARED') {
      return res.status(400).json({ error: 'Bike rides can only be booked as a normal ride' });
    }

        const result = await rideService.createRide({
      passengerUserId: req.user.userId,
      pickup, destination, vehicleType, rideType, couponCode,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

// GET /api/rides/my
async function myRides(req, res, next) {
  try {
    const rides = await rideService.getMyRides(req.user.userId, req.user.role);
    res.status(200).json({ rides });
  } catch (err) {
    next(err);
  }
}

// GET /api/rides/available (driver only)
async function availableRides(req, res, next) {
  try {
    const rides = await rideService.getAvailableRidesForDriverUser(req.user.userId);
    res.status(200).json({ rides });
  } catch (err) {
    next(err);
  }
}

// GET /api/rides/:rideId
async function getRide(req, res, next) {
  try {
    const ride = await rideService.getRideDetails(req.params.rideId);
    res.status(200).json({ ride });
  } catch (err) {
    next(err);
  }
}

// GET /api/rides/:rideId/matches
async function getMatches(req, res, next) {
  try {
    const matches = await rideService.getRideMatches(req.params.rideId);
    res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/:rideId/request-match/:matchId  (passenger A -> one co-passenger)
async function requestMatch(req, res, next) {
  try {
    const result = await rideService.requestMatch(req.params.rideId, req.params.matchId, req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/:rideId/cancel-match-request
async function cancelMatchRequest(req, res, next) {
  try {
    res.status(200).json(await rideService.cancelMatchRequest(req.params.rideId, req.user.userId));
  } catch (err) {
    next(err);
  }
}

// GET /api/rides/match-requests/incoming  (passenger B)
async function incomingMatchRequests(req, res, next) {
  try {
    const requests = await rideService.getIncomingMatchRequests(req.user.userId);
    res.status(200).json({ requests });
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/match-requests/:matchId/accept | /decline
function respondToMatchRequest(action) {
  return async (req, res, next) => {
    try {
      const result = await rideService.respondToMatchRequest(req.params.matchId, req.user.userId, action);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

// GET /api/rides/:rideId/trip
async function getTrip(req, res, next) {
  try {
    const trip = await rideService.getRideTrip(req.params.rideId, req.user.userId, req.user.role);
    res.status(200).json({ trip });
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/:rideId/passengers/:passengerId/paid (driver)
async function markPassengerPaid(req, res, next) {
  try {
    const result = await rideService.markPassengerPaid(
      req.params.rideId, req.params.passengerId, req.user.userId, req.body.method
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/:rideId/accept (driver only)
async function acceptRide(req, res, next) {
  try {
    const result = await rideService.acceptRide(req.params.rideId, req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// PATCH /api/rides/:rideId/status (driver only)
async function updateStatus(req, res, next) {
  try {
    const { status, tollAmount } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'status is required' });
    }
    const result = await rideService.updateRideStatus(req.params.rideId, status, req.user.userId, { tollAmount });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// POST /api/rides/:rideId/cancel
async function cancelRide(req, res, next) {
  try {
    const { reason } = req.body;
    const result = await rideService.cancelRide(req.params.rideId, req.user.userId, reason);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createRide, myRides, availableRides, getRide,
  getMatches, acceptRide, updateStatus, cancelRide,
  requestMatch, cancelMatchRequest, incomingMatchRequests, respondToMatchRequest, getTrip, markPassengerPaid,
};