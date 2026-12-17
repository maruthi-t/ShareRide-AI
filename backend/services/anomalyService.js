// backend/services/anomalyService.js
//
// Pulls REAL behavioral data from the database (not synthetic) and
// sends it to the Python Isolation Forest model. Will return an empty
// population until the Ride Booking module generates real ride/payment
// history - that's expected on a fresh install, not a bug. The queries
// below are wired directly to the real schema tables (rides, payments,
// fare_calculations) so this works immediately once rides exist.

const axios = require('axios');
const { pool } = require('../config/db');
require('dotenv').config();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
const mlClient = axios.create({ baseURL: ML_SERVICE_URL, timeout: 15000 });

// ------------------------------------------------------------------
// Builds one behavioral feature row per user who has at least one
// ride on record (passenger or driver side).
// ------------------------------------------------------------------
async function buildUserBehaviorFeatures() {
  const [rows] = await pool.query(`
    SELECT
      u.user_id AS userId,
      COUNT(DISTINCT r.ride_id) AS totalRides,
      SUM(CASE WHEN r.status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledRides,
      SUM(CASE WHEN r.requested_at >= NOW() - INTERVAL 1 DAY THEN 1 ELSE 0 END) AS ridesLast24h,
      COALESCE(AVG(fc.final_fare), 0) AS avgFare,
      COALESCE(SUM(p.failed_attempts), 0) AS failedPayments
    FROM app_users u
    LEFT JOIN rides r ON (r.passenger_id = u.user_id OR r.driver_id = u.user_id)
    LEFT JOIN fare_calculations fc ON fc.ride_id = r.ride_id
    LEFT JOIN payments p ON p.ride_id = r.ride_id
    WHERE u.role IN ('PASSENGER', 'DRIVER')
    GROUP BY u.user_id
    HAVING totalRides > 0
  `);

  return rows.map((r) => {
    // MySQL aggregate functions (SUM/COUNT) can come back from the
    // driver as strings rather than numbers - explicitly coerce every
    // numeric field here so the JSON sent to the Python ML service is
    // never a string where a number is expected (that mismatch throws
    // "'>' not supported between instances of 'str' and 'int'" on the
    // Python side, since Python doesn't auto-coerce types like JS does).
    const totalRides = Number(r.totalRides) || 0;
    const cancelledRides = Number(r.cancelledRides) || 0;
    return {
      userId: r.userId,
      totalRides,
      cancelledRides,
      cancellationRate: totalRides > 0 ? cancelledRides / totalRides : 0,
      ridesLast24h: Number(r.ridesLast24h) || 0,
      avgFare: parseFloat(r.avgFare) || 0,
      failedPayments: Number(r.failedPayments) || 0,
    };
  });
}

// ------------------------------------------------------------------
// Runs a full anomaly scan across all users with ride history.
// ------------------------------------------------------------------
async function runAnomalyScan() {
  const users = await buildUserBehaviorFeatures();

  if (users.length === 0) {
    return {
      message: 'No ride history yet - nothing to analyze. This will populate once the Ride Booking module is active.',
      results: [],
    };
  }

  try {
    const { data } = await mlClient.post('/predict/anomaly', { users });
    return data;
  } catch (err) {
    if (err.response) {
      const mlErr = new Error(err.response.data.error || 'ML service returned an error');
      mlErr.status = err.response.status;
      throw mlErr;
    }
    const connErr = new Error('ML anomaly service is unavailable. Is the Python service running?');
    connErr.status = 503;
    throw connErr;
  }
}

// ------------------------------------------------------------------
// Persists any POSSIBLE_ANOMALY results into fraud_alerts for admin
// review. Per the spec: we NEVER auto-ban - admin reviews every alert.
// ------------------------------------------------------------------
async function saveFlaggedAlerts(results) {
  const flagged = (results || []).filter((r) => r.result === 'POSSIBLE_ANOMALY');

  for (const r of flagged) {
    await pool.query(
      `INSERT INTO fraud_alerts (user_id, alert_type, result, details, status)
       VALUES (?, ?, ?, ?, 'PENDING_REVIEW')`,
      [r.userId, r.primaryReason || 'SUSPICIOUS_BEHAVIOR', r.result, JSON.stringify(r)]
    );
  }

  return flagged.length;
}

// ------------------------------------------------------------------
// Admin-facing: list alerts pending/already reviewed.
// ------------------------------------------------------------------
async function listFraudAlerts() {
  const [rows] = await pool.query(`
    SELECT fa.*, u.full_name, u.email, u.role
    FROM fraud_alerts fa
    JOIN app_users u ON u.user_id = fa.user_id
    ORDER BY fa.created_at DESC
    LIMIT 100
  `);
  return rows;
}

// ------------------------------------------------------------------
// Admin marks an alert as REVIEWED or DISMISSED - never an automatic ban.
// ------------------------------------------------------------------
async function reviewAlert(alertId, adminUserId, newStatus) {
  await pool.query(
    `UPDATE fraud_alerts SET status = ?, reviewed_by_admin_id = ? WHERE alert_id = ?`,
    [newStatus, adminUserId, alertId]
  );
}

module.exports = {
  buildUserBehaviorFeatures,
  runAnomalyScan,
  saveFlaggedAlerts,
  listFraudAlerts,
  reviewAlert,
};