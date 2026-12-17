// frontend/src/services/adminSetupService.js
// Wraps the hidden POST /api/auth/admin-setup endpoint.

import api from './api.js';

export async function setupAdmin({ fullName, email, phone, password, confirmPassword, setupKey }) {
  const res = await api.post('/auth/admin-setup', { fullName, email, phone, password, confirmPassword, setupKey });
  return res.data;
}