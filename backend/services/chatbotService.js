// backend/services/chatbotService.js
// Handles saving/retrieving ShareBot chat messages and generating replies.
// Works for both guests (userId = null) and logged-in users.

const { pool } = require('../config/db');
const groqService = require('./groqService');

const HISTORY_LIMIT = 20; // how many recent messages to load for context/display

async function saveMessage(userId, sessionId, sender, messageText, language) {
  await pool.query(
    `INSERT INTO chatbot_messages (user_id, session_id, sender, message_text, language) VALUES (?, ?, ?, ?, ?)`,
    [userId || null, sessionId, sender, messageText, language || 'en']
  );
}

async function getRecentHistory(sessionId) {
  const [rows] = await pool.query(
    `SELECT sender, message_text, created_at FROM chatbot_messages
     WHERE session_id = ? ORDER BY created_at ASC LIMIT ?`,
    [sessionId, HISTORY_LIMIT]
  );
  return rows;
}

// ------------------------------------------------------------------
// Handles a new user message: saves it, asks Groq for a reply
// (using recent history for context), saves the bot reply, returns it.
// ------------------------------------------------------------------
async function sendMessage(userId, sessionId, message, language) {
  const recentHistory = await getRecentHistory(sessionId);

  await saveMessage(userId, sessionId, 'USER', message, language);

  const reply = await groqService.generateChatReply({
    userMessage: message,
    language: language || 'en',
    accountContext: null, // no active-ride lookup wired in yet
    recentHistory,
  });

  await saveMessage(userId, sessionId, 'BOT', reply, language);

  return { reply };
}

async function getHistory(sessionId) {
  const messages = await getRecentHistory(sessionId);
  return messages;
}

module.exports = { sendMessage, getHistory };