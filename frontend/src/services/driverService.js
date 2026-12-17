// frontend/src/services/driverService.js
// Wraps /api/driver/documents built in backend Step 14.

import api from './api.js';

export async function uploadDocument(documentType, file, expiryDate) {
  const formData = new FormData();
  formData.append('documentType', documentType);
  formData.append('document', file);
  if (expiryDate) formData.append('expiryDate', expiryDate);

  const res = await api.post('/driver/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function getMyDocuments() {
  const res = await api.get('/driver/documents');
  return res.data; // { verificationStatus, rejectionReason, appealMessage, appealedAt, documents }
}

export async function submitAppeal(message) {
  const res = await api.post('/driver/appeal', { message });
  return res.data;
}

export async function updateLocation(lat, lng) {
  const res = await api.patch('/driver/location', { lat, lng });
  return res.data;
}

export async function getMySummary() {
  const res = await api.get('/driver/summary');
  return res.data; // { vehicle, licenseNumber, rideCounts, earnings }
}

export async function uploadVehiclePhoto(file) {
  const formData = new FormData();
  formData.append('photo', file);

  const res = await api.post('/driver/vehicle-photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

// Real online/offline toggle - opens/closes a driver_sessions row
// server-side so online hours are computed from actual elapsed time.
export async function setOnlineStatus(online) {
  const res = await api.post('/driver/online', { online });
  return res.data; // { isOnline }
}