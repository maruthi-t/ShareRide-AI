// frontend/src/services/scheduledRideService.js
// Wraps /api/scheduled-rides built in backend Step 16.

import api from './api.js';

export async function createScheduledRide(data) {
  const res = await api.post('/scheduled-rides', data);
  return res.data;
}

export async function getMyScheduledRides() {
  const res = await api.get('/scheduled-rides/my');
  return res.data.scheduledRides;
}

export async function cancelScheduledRide(id) {
  const res = await api.delete(`/scheduled-rides/${id}`);
  return res.data;
}