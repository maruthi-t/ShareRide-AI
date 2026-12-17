// backend/services/adminActivityService.js
//
// Records who did what admin action and when. Nothing in the app
// previously tracked the ACTING admin - a driver's rejection_reason
// tells you why, but not which admin made the call. This is a
// separate audit trail table (admin_activity_log, migration 013),
// intentionally kept append-only and simple (no edit/delete of log
// rows - that would defeat the point of an audit trail).

const { pool } = require('../config/db');

async function logActivity(adminUserId, actionType, targetType, targetId, details) {
  await pool.query(
    `INSERT INTO admin_activity_log (admin_user_id, action_type, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`,
    [adminUserId, actionType, targetType, targetId ?? null, details ?? null]
  );
}

async function listActivity(limit = 100) {
  const [rows] = await pool.query(
    `SELECT l.log_id, l.action_type, l.target_type, l.target_id, l.details, l.created_at,
            u.full_name AS adminName
     FROM admin_activity_log l
     JOIN app_users u ON u.user_id = l.admin_user_id
     ORDER BY l.created_at DESC
     LIMIT ?`,
    [limit]
  );
  return rows;
}

module.exports = { logActivity, listActivity };