// frontend/src/services/favoriteDriverService.js
// Wraps /api/favorites - real, DB-backed favorite drivers.

import api from './api.js';

export async function getFavoriteDrivers() {
  const res = await api.get('/favorites');
  return res.data.favorites;
}

export async function addFavoriteDriver(driverUserId) {
  await api.post(`/favorites/${driverUserId}`);
}

export async function removeFavoriteDriver(driverUserId) {
  await api.delete(`/favorites/${driverUserId}`);
}
