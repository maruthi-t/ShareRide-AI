// frontend/src/services/infoService.js
// Wraps /api/info/insurance-safety built in backend Step 17.

import api from './api.js';

export async function getInsuranceSafetyInfo() {
  const res = await api.get('/info/insurance-safety');
  return res.data;
}