// frontend/src/services/safetyService.js
// Wraps /api/safety/* built in backend Step 15.

import api from './api.js';

export async function addEmergencyContact(data) {
  const res = await api.post('/safety/emergency-contacts', data);
  return res.data;
}

export async function listEmergencyContacts() {
  const res = await api.get('/safety/emergency-contacts');
  return res.data.contacts;
}

export async function deleteEmergencyContact(id) {
  const res = await api.delete(`/safety/emergency-contacts/${id}`);
  return res.data;
}

export async function triggerSOS(rideId, latitude, longitude) {
  const res = await api.post('/safety/sos', { rideId, latitude, longitude });
  return res.data;
}

export async function getRideSafetyInfo(rideId) {
  const res = await api.get(`/safety/ride/${rideId}/info`);
  return res.data.info;
}

export async function createShareLink(rideId) {
  const res = await api.post(`/safety/ride/${rideId}/share-link`);
  return res.data;
}