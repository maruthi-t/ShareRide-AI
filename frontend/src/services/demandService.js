// frontend/src/services/demandService.js
// Wraps /api/demand/recommended built in backend Step 10 - powers the
// driver dashboard's "AI Recommended Zone" cards.

import api from './api.js';

export async function getRecommendedZones() {
  const res = await api.get('/demand/recommended');
  return res.data; // { hour, dayOfWeek, zones }
}