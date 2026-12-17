// frontend/src/services/ratingService.js
// Wraps /api/ratings built in backend Step 16.

import api from './api.js';

export async function submitRating(rideId, ratedUserId, stars, reviewText) {
  const res = await api.post('/ratings', { rideId, ratedUserId, stars, reviewText });
  return res.data;
}

export async function getMyRatings() {
  const res = await api.get('/ratings/my');
  return res.data;
}

// Ratings for a different user (driver or passenger you're matched
// with on an active ride) - honors THEIR "Show my rating to others"
// setting. Response includes `visible: false` when they've hidden it.
export async function getUserRating(userId) {
  const res = await api.get(`/ratings/user/${userId}`);
  return res.data;
}