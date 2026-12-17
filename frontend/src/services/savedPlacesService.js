// frontend/src/services/savedPlacesService.js
// Wraps /api/saved-places - real, DB-backed quick-select addresses.

import api from './api.js';

export async function getSavedPlaces() {
  const res = await api.get('/saved-places');
  return res.data.places;
}

export async function addSavedPlace({ label, formattedAddress, latitude, longitude }) {
  const res = await api.post('/saved-places', { label, formattedAddress, latitude, longitude });
  return res.data.place;
}

export async function deleteSavedPlace(placeId) {
  await api.delete(`/saved-places/${placeId}`);
}
