// backend/services/driverSessionService.js
//
// Tracks when a driver goes online/offline via driver_sessions rows,
// so "online hours" and "earnings per hour" are computed from real
// timestamps instead of being invented. A session with ended_at IS
// NULL means the driver is currently online right now.

const { pool } = require('../config/db');

async function goOnline(driverId) {
  // Avoid stacking duplicate open sessions if the client double-fires.
  const [[openSession]] = await pool.query(
    `SELECT session_id FROM driver_sessions WHERE driver_id = ? AND ended_at IS NULL LIMIT 1`,
    [driverId]
  );
  if (!openSession) {
    await pool.query(`INSERT INTO driver_sessions (driver_id, started_at) VALUES (?, NOW())`, [driverId]);
  }
  await pool.query(`UPDATE drivers SET is_online = 1 WHERE driver_id = ?`, [driverId]);
}

async function goOffline(driverId) {
  await pool.query(
    `UPDATE driver_sessions SET ended_at = NOW() WHERE driver_id = ? AND ended_at IS NULL`,
    [driverId]
  );
  await pool.query(`UPDATE drivers SET is_online = 0 WHERE driver_id = ?`, [driverId]);
}

// Total online seconds for "today" (server's local calendar day),
// counting any still-open session up to right now.
async function getOnlineSecondsToday(driverId) {
  const [[row]] = await pool.query(
    `SELECT COALESCE(SUM(
       TIMESTAMPDIFF(SECOND, started_at, COALESCE(ended_at, NOW()))
     ), 0) AS totalSeconds
     FROM driver_sessions
     WHERE driver_id = ? AND DATE(started_at) = CURDATE()`,
    [driverId]
  );
  return Number(row.totalSeconds) || 0;
}

module.exports = { goOnline, goOffline, getOnlineSecondsToday };
