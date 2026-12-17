// frontend/src/services/notificationService.js
// Wraps /api/notifications built in backend Step 13.

import api from './api.js';

export async function listNotifications() {
  const res = await api.get('/notifications');
  return res.data.notifications;
}

export async function markAsRead(id) {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
}