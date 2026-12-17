// backend/services/notificationService.js
// Real database-backed notifications (per spec section 24).
// Ride events (Step 13) call createNotification() directly - this
// isn't a stub, it's the actual implementation, just focused on what
// the ride module needs right now (list/read come with the frontend
// notification bell later).

const { pool } = require('../config/db');

const VALID_TYPES = [
  'MATCH_FOUND', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'RIDE_STARTED',
  'RIDE_COMPLETED', 'SCHEDULED_REMINDER', 'SAVING_SUMMARY', 'SYSTEM',
  'SAFETY_ALERT', 'PROMOTION',
  // Admin Notifications (spec item #10)
  'NEW_DRIVER_REGISTRATION', 'DOCUMENT_UPLOADED', 'DOCUMENT_REUPLOADED',
  'VERIFICATION_REQUESTED', 'DOCUMENT_EXPIRING', 'DRIVER_APPEAL',
];

// A notification is always a side effect of some other real action
// (booking a ride, uploading a document, verifying an email) - it
// should never be the reason that real action fails. Both functions
// below catch and log internally instead of throwing, so a notification
// insert failing (bad enum value, DB hiccup, etc) can't cascade into
// breaking OTP verification, document upload, ride booking, etc.
async function createNotification(userId, type, title, message) {
  try {
    const safeType = VALID_TYPES.includes(type) ? type : 'SYSTEM';
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)`,
      [userId, safeType, title, message]
    );
  } catch (err) {
    console.error(`[notificationService] createNotification failed (user ${userId}, type ${type}):`, err.message);
  }
}

// ------------------------------------------------------------------
// Sends the same notification to every active admin account. Used for
// the Admin Notifications section (new driver registration, document
// uploaded/re-uploaded, verification requested, document expiring).
// ------------------------------------------------------------------
async function notifyAdmins(type, title, message) {
  try {
    const [admins] = await pool.query(
      `SELECT user_id FROM app_users WHERE role = 'ADMIN' AND is_active = 1`
    );
    await Promise.all(admins.map((a) => createNotification(a.user_id, type, title, message)));
  } catch (err) {
    console.error(`[notificationService] notifyAdmins failed (type ${type}):`, err.message);
  }
}

async function listNotifications(userId, limit = 50) {
  const [rows] = await pool.query(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, limit]
  );
  return rows;
}

async function markAsRead(notificationId, userId) {
  await pool.query(
    `UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?`,
    [notificationId, userId]
  );
}

// ------------------------------------------------------------------
// Shared by both the manual Broadcast panel (adminController.sendBroadcast)
// and the automated high-cancellation-zone alert (zoneAlertService) -
// one implementation, so both paths behave identically.
// ------------------------------------------------------------------
async function broadcastToAudience(audience, title, message) {
  let where = `is_active = 1 AND role IN ('PASSENGER', 'DRIVER')`;
  if (audience === 'PASSENGER' || audience === 'DRIVER') {
    where = `is_active = 1 AND role = '${audience}'`;
  }

  const [recipients] = await pool.query(`SELECT user_id FROM app_users WHERE ${where}`);
  await Promise.all(recipients.map((r) => createNotification(r.user_id, 'SYSTEM', title, message)));
  return recipients.length;
}

module.exports = { createNotification, notifyAdmins, broadcastToAudience, listNotifications, markAsRead };