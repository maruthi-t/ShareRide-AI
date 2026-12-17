// frontend/src/services/contactService.js
// Wraps public POST /api/contact.

import api from './api.js';

export async function submitContactForm({ name, email, phone, message }) {
  const res = await api.post('/contact', { name, email, phone, message });
  return res.data;
}
