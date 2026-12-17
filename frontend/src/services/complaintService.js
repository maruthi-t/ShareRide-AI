// frontend/src/services/complaintService.js
// Wraps /api/complaints built in backend Step 17.

import api from './api.js';

export async function fileComplaint(description, rideId, category) {
  const res = await api.post('/complaints', { description, rideId, category });
  return res.data;
}

export async function getMyComplaints() {
  const res = await api.get('/complaints/my');
  return res.data.complaints;
}