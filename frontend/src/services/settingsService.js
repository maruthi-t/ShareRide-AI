// frontend/src/services/settingsService.js
// Wraps /api/settings - real, account-level notification/privacy
// preferences (see backend/services/settingsService.js).

import api from './api.js';

export async function getSettings() {
  const res = await api.get('/settings');
  return res.data.settings;
}

export async function updateSettings(partialSettings) {
  const res = await api.patch('/settings', partialSettings);
  return res.data.settings;
}
