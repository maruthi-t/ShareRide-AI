// frontend/src/services/chatbotService.js
// Wraps /api/chatbot/* built in backend Step 12.

import api from './api.js';

export async function sendMessage(message, sessionId, language) {
  const res = await api.post('/chatbot/message', { message, sessionId, language });
  return res.data; // { reply }
}

export async function getHistory(sessionId) {
  const res = await api.get('/chatbot/history', { params: { sessionId } });
  return res.data.messages;
}