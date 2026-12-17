// frontend/src/services/mapService.js
// Wraps the /api/maps/* endpoints built in backend Step 7.

import api from './api.js';

export async function searchLocation(query) {
  const res = await api.get('/maps/search', { params: { q: query } });
  return res.data.results;
}

export async function reverseGeocode(lat, lng) {
  const res = await api.get('/maps/reverse', { params: { lat, lng } });
  return res.data;
}

export async function getRoute(originLat, originLng, destLat, destLng) {
  const res = await api.post('/maps/route', { originLat, originLng, destLat, destLng });
  return res.data;
}