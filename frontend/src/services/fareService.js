// frontend/src/services/fareService.js
// Wraps /api/fare/estimate built in backend Step 9.

import api from './api.js';

export async function estimateFare({ pickupLat, pickupLng, destLat, destLng, vehicleType }) {
  const res = await api.post('/fare/estimate', { pickupLat, pickupLng, destLat, destLng, vehicleType });
  return res.data;
}