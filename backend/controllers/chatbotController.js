// backend/controllers/chatbotController.js
// Handles ShareBot chat: sending a message (gets AI reply) and
// fetching chat history for a session. Works for guests and logged-in
// users alike (see routes/chatbotRoutes.js -> optionalVerifyToken).

const chatbotService = require('../services/chatbotService');

// POST /api/chatbot/message
// Body: { message, sessionId, language }
async function sendMessage(req, res, next) {
  try {
    const { message, sessionId, language } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'message is required' });
    }
    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    const userId = req.user ? req.user.userId : null;
    const result = await chatbotService.sendMessage(userId, sessionId, message.trim(), language);

    res.status(200).json(result); // { reply }
  } catch (err) {
    next(err);
  }
}

// GET /api/chatbot/history?sessionId=...
async function getHistory(req, res, next) {
  try {
    const { sessionId } = req.query;

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    const messages = await chatbotService.getHistory(sessionId);
    res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
}

module.exports = { sendMessage, getHistory };