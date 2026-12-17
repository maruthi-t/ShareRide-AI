// frontend/src/services/rideService.js
// Wraps /api/rides/* endpoints built in backend Step 13.

import api from './api.js';

export async function createRide({ pickup, destination, vehicleType, rideType, couponCode }) {
  const res = await api.post('/rides', { pickup, destination, vehicleType, rideType, couponCode });
  return res.data;
}

export async function getMyRides() {
  const res = await api.get('/rides/my');
  return res.data.rides;
}

export async function getRideDetails(rideId) {
  const res = await api.get(`/rides/${rideId}`);
  return res.data.ride;
}

export async function getRideMatches(rideId) {
  const res = await api.get(`/rides/${rideId}/matches`);
  return res.data.matches;
}

// Passenger A sends a request to ONE co-passenger (nothing is merged yet).
export async function requestMatch(rideId, matchId) {
  const res = await api.post(`/rides/${rideId}/request-match/${matchId}`);
  return res.data;
}

export async function cancelMatchRequest(rideId) {
  const res = await api.post(`/rides/${rideId}/cancel-match-request`);
  return res.data;
}

// Passenger B: requests waiting for an answer, and the answer itself.
export async function getIncomingMatchRequests() {
  const res = await api.get('/rides/match-requests/incoming');
  return res.data.requests;
}

export async function acceptMatchRequest(matchId) {
  const res = await api.post(`/rides/match-requests/${matchId}/accept`);
  return res.data;
}

export async function declineMatchRequest(matchId) {
  const res = await api.post(`/rides/match-requests/${matchId}/decline`);
  return res.data;
}

// One shared trip with every passenger, their own fares and paid status.
export async function getRideTrip(rideId) {
  const res = await api.get(`/rides/${rideId}/trip`);
  return res.data.trip;
}

// Driver marks one passenger as paid.
export async function markPassengerPaid(rideId, passengerId, method = 'UPI_SIMULATED') {
  const res = await api.post(`/rides/${rideId}/passengers/${passengerId}/paid`, { method });
  return res.data;
}

export async function cancelRide(rideId, reason) {
  const res = await api.post(`/rides/${rideId}/cancel`, { reason });
  return res.data;
}

// ---- Driver-side functions (backend Step 13) ----

export async function getAvailableRides() {
  const res = await api.get('/rides/available');
  return res.data.rides;
}

export async function acceptRide(rideId) {
  const res = await api.post(`/rides/${rideId}/accept`);
  return res.data;
}

export async function updateRideStatus(rideId, status, tollAmount) {
  const res = await api.patch(`/rides/${rideId}/status`, { status, tollAmount });
  return res.data;
}