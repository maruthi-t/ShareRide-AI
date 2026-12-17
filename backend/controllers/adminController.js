// backend/controllers/adminController.js
// Driver verification review. This is the first real admin module -
// the full Admin Panel (later step) will add more sections here
// (analytics, user management, etc), reusing this same file/pattern.

const { pool } = require('../config/db');
const notificationService = require('../services/notificationService');
const safetyService = require('../services/safetyService');
const complaintService = require('../services/complaintService');
const activityService = require('../services/adminActivityService');
const authService = require('../services/authService');

// ------------------------------------------------------------------
// GET /api/admin/drivers/pending
// Optional ?status=VERIFIED|REJECTED|SUSPENDED|PENDING|UNDER_REVIEW|ALL
// lets the same list power every tab in the Driver Verification
// section (Pending, Under Review, Verified, Rejected, Suspended),
// not just the "awaiting review" queue.
// ------------------------------------------------------------------
async function listPendingDrivers(req, res, next) {
  try {
    const { status } = req.query;
    let where = `d.verification_status IN ('PENDING', 'UNDER_REVIEW')`;
    const params = [];

    if (status && status !== 'ALL') {
      const validStatuses = ['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status filter' });
      }
      where = `d.verification_status = ?`;
      params.push(status);
    } else if (status === 'ALL') {
      where = `1=1`;
    }

    const [rows] = await pool.query(
      `SELECT d.driver_id, d.verification_status, d.rejection_reason, d.suspension_reason,
              d.license_number, d.license_expiry,
              u.full_name, u.email, u.phone, u.created_at
       FROM drivers d
       JOIN app_users u ON u.user_id = d.user_id
       WHERE ${where}
       ORDER BY u.created_at ASC`,
      params
    );
    res.status(200).json({ drivers: rows });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/drivers/summary
// Powers the Verification Dashboard summary cards: Total, Pending,
// Verified, Rejected, Suspended (real counts, not placeholders).
// ------------------------------------------------------------------
async function getVerificationSummary(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT verification_status AS status, COUNT(*) AS count
       FROM drivers
       GROUP BY verification_status`
    );

    const summary = { total: 0, pending: 0, underReview: 0, verified: 0, rejected: 0, suspended: 0 };
    for (const row of rows) {
      summary.total += row.count;
      if (row.status === 'PENDING') summary.pending = row.count;
      if (row.status === 'UNDER_REVIEW') summary.underReview = row.count;
      if (row.status === 'VERIFIED') summary.verified = row.count;
      if (row.status === 'REJECTED') summary.rejected = row.count;
      if (row.status === 'SUSPENDED') summary.suspended = row.count;
    }

    res.status(200).json({ summary });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/drivers/:driverId
// Full profile + documents + vehicles, for the admin review screen.
// ------------------------------------------------------------------
async function getDriverDetails(req, res, next) {
  try {
    const { driverId } = req.params;

    const [[driver]] = await pool.query(
      `SELECT d.*, u.full_name, u.email, u.phone
       FROM drivers d JOIN app_users u ON u.user_id = d.user_id
       WHERE d.driver_id = ?`,
      [driverId]
    );
    if (!driver) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    const [documents] = await pool.query(
      `SELECT * FROM driver_documents WHERE driver_id = ? ORDER BY uploaded_at DESC`,
      [driverId]
    );
    const [vehicles] = await pool.query(`SELECT * FROM vehicles WHERE driver_id = ?`, [driverId]);

    res.status(200).json({ driver, documents, vehicles });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/drivers/documents/:documentId/review
// Body: { status: "APPROVED" | "REJECTED" }
// ------------------------------------------------------------------
async function reviewDocument(req, res, next) {
  try {
    const { documentId } = req.params;
    const { status } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'status must be APPROVED or REJECTED' });
    }

    await pool.query(
      `UPDATE driver_documents SET status = ?, reviewed_at = NOW() WHERE document_id = ?`,
      [status, documentId]
    );
    await activityService.logActivity(req.user.userId, `DOCUMENT_${status}`, 'DOCUMENT', documentId);

    res.status(200).json({ message: 'Document review updated' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/drivers/:driverId/verification
// Body: { status: "VERIFIED" | "REJECTED", reason? }
// This is the gate from Step 13's acceptRide() - only VERIFIED
// drivers can accept ride requests.
// ------------------------------------------------------------------
async function updateDriverVerification(req, res, next) {
  try {
    const { driverId } = req.params;
    const { status, reason } = req.body;

    if (!['VERIFIED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'status must be VERIFIED or REJECTED' });
    }

    const [[driver]] = await pool.query('SELECT user_id FROM drivers WHERE driver_id = ?', [driverId]);
    if (!driver) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    await pool.query(
      `UPDATE drivers SET verification_status = ?, rejection_reason = ? WHERE driver_id = ?`,
      [status, status === 'REJECTED' ? (reason || null) : null, driverId]
    );

    const message = status === 'VERIFIED'
      ? 'Congratulations! Your driver account has been verified. You can now go online and accept rides.'
      : `Your driver verification was not approved. Reason: ${reason || 'Not specified'}. Please contact support or resubmit documents.`;

    await notificationService.createNotification(driver.user_id, 'SYSTEM', 'Driver verification update', message);
    await activityService.logActivity(req.user.userId, `DRIVER_${status}`, 'DRIVER', driverId, reason || null);

    res.status(200).json({ message: 'Driver verification status updated', status });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/drivers/:driverId/suspend
// Body: { reason }
// Only a currently VERIFIED driver can be suspended - suspending an
// already-pending/rejected driver doesn't make sense (they were never
// live in the first place).
// ------------------------------------------------------------------
async function suspendDriver(req, res, next) {
  try {
    const { driverId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'A suspension reason is required' });
    }

    const [[driver]] = await pool.query('SELECT user_id, verification_status FROM drivers WHERE driver_id = ?', [driverId]);
    if (!driver) {
      return res.status(404).json({ error: 'Driver not found' });
    }
    if (driver.verification_status !== 'VERIFIED') {
      return res.status(400).json({ error: 'Only a verified driver can be suspended' });
    }

    // A suspended driver must also be taken offline immediately - they
    // shouldn't keep showing up in the available-rides pool.
    await pool.query(
      `UPDATE drivers SET verification_status = 'SUSPENDED', suspension_reason = ?, is_online = 0 WHERE driver_id = ?`,
      [reason, driverId]
    );

    await notificationService.createNotification(
      driver.user_id, 'SYSTEM', 'Account suspended',
      `Your driver account has been suspended. Reason: ${reason}. Contact support if you believe this is a mistake.`
    );
    await activityService.logActivity(req.user.userId, 'DRIVER_SUSPENDED', 'DRIVER', driverId, reason);

    res.status(200).json({ message: 'Driver suspended', status: 'SUSPENDED' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/drivers/:driverId/reactivate
// Only a currently SUSPENDED driver can be reactivated back to VERIFIED.
// ------------------------------------------------------------------
async function reactivateDriver(req, res, next) {
  try {
    const { driverId } = req.params;

    const [[driver]] = await pool.query('SELECT user_id, verification_status FROM drivers WHERE driver_id = ?', [driverId]);
    if (!driver) {
      return res.status(404).json({ error: 'Driver not found' });
    }
    if (driver.verification_status !== 'SUSPENDED') {
      return res.status(400).json({ error: 'Only a suspended driver can be reactivated' });
    }

    await pool.query(
      `UPDATE drivers SET verification_status = 'VERIFIED', suspension_reason = NULL WHERE driver_id = ?`,
      [driverId]
    );

    await notificationService.createNotification(
      driver.user_id, 'SYSTEM', 'Account reactivated',
      'Your driver account has been reactivated. You can now go online and accept rides again.'
    );
    await activityService.logActivity(req.user.userId, 'DRIVER_REACTIVATED', 'DRIVER', driverId);

    res.status(200).json({ message: 'Driver reactivated', status: 'VERIFIED' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/vehicles/:vehicleId/review
// Body: { status: "VERIFIED" | "REJECTED", reason? }
// Vehicle Verification, tracked separately from document verification -
// a driver's documents can be fully approved while their vehicle
// details are still pending or rejected.
// ------------------------------------------------------------------
async function reviewVehicle(req, res, next) {
  try {
    const { vehicleId } = req.params;
    const { status, reason } = req.body;

    if (!['VERIFIED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'status must be VERIFIED or REJECTED' });
    }

    const [[vehicle]] = await pool.query(
      `SELECT v.driver_id, u.user_id FROM vehicles v
       JOIN drivers d ON d.driver_id = v.driver_id
       JOIN app_users u ON u.user_id = d.user_id
       WHERE v.vehicle_id = ?`,
      [vehicleId]
    );
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    await pool.query(
      `UPDATE vehicles SET verification_status = ?, rejection_reason = ? WHERE vehicle_id = ?`,
      [status, status === 'REJECTED' ? (reason || null) : null, vehicleId]
    );

    const message = status === 'VERIFIED'
      ? 'Your vehicle details have been verified.'
      : `Your vehicle details were not approved. Reason: ${reason || 'Not specified'}. Please update your vehicle details.`;

    await notificationService.createNotification(vehicle.user_id, 'SYSTEM', 'Vehicle verification update', message);
    await activityService.logActivity(req.user.userId, `VEHICLE_${status}`, 'VEHICLE', vehicleId, reason || null);

    res.status(200).json({ message: 'Vehicle verification status updated', status });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/safety/sos-alerts
// ------------------------------------------------------------------
async function listSOSAlerts(req, res, next) {
  try {
    const alerts = await safetyService.listSOSAlerts();
    res.status(200).json({ alerts });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/safety/sos-alerts/:id
// Body: { status: "ACKNOWLEDGED" | "RESOLVED" }
// ------------------------------------------------------------------
async function updateSOSAlert(req, res, next) {
  try {
    const { status } = req.body;
    await safetyService.updateSOSAlertStatus(req.params.id, status);
    await activityService.logActivity(req.user.userId, `SOS_${status}`, 'SOS_ALERT', req.params.id);
    res.status(200).json({ message: 'SOS alert updated' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/complaints
// ------------------------------------------------------------------
async function listComplaints(req, res, next) {
  try {
    const complaints = await complaintService.listAllComplaints();
    res.status(200).json({ complaints });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/complaints/:id
// Body: { status: "OPEN" | "IN_PROGRESS" | "RESOLVED" }
// ------------------------------------------------------------------
async function updateComplaint(req, res, next) {
  try {
    const { status } = req.body;
    await complaintService.updateComplaintStatus(req.params.id, status);
    await activityService.logActivity(req.user.userId, `COMPLAINT_${status}`, 'COMPLAINT', req.params.id);
    res.status(200).json({ message: 'Complaint updated' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/documents/expiring
// Real, DB-driven expiry monitoring across ALL drivers (verified or
// not) - uses driver_documents.expiry_date (see migration 005).
// Returns anything already expired or expiring within 30 days.
// ------------------------------------------------------------------
async function listExpiringDocuments(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT dd.document_id, dd.document_type, dd.expiry_date, dd.status,
              d.driver_id, u.full_name AS driverName,
              DATEDIFF(dd.expiry_date, CURDATE()) AS daysLeft
       FROM driver_documents dd
       JOIN drivers d ON d.driver_id = dd.driver_id
       JOIN app_users u ON u.user_id = d.user_id
       WHERE dd.expiry_date IS NOT NULL
         AND dd.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
       ORDER BY dd.expiry_date ASC`
    );
    res.status(200).json({
      documents: rows.map((r) => ({ ...r, expired: r.daysLeft < 0 })),
    });
  } catch (err) {
    next(err);
  }
}

// ====================================================================
// 👥 Users (Passengers & Drivers)
// ====================================================================

// ------------------------------------------------------------------
// GET /api/admin/users/summary
// Real per-role counts, so the Users tab can show
// "Passengers (142)" / "Drivers (58)" / "Admins (2)" on the tab
// buttons themselves, not just buried in the Analytics tab.
// ------------------------------------------------------------------
async function getUserCounts(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT role, COUNT(*) AS count FROM app_users GROUP BY role`
    );
    const counts = { PASSENGER: 0, DRIVER: 0, ADMIN: 0 };
    for (const row of rows) counts[row.role] = row.count;
    res.status(200).json({ counts });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/users?role=PASSENGER|DRIVER|ADMIN|ALL
// ------------------------------------------------------------------
async function listUsers(req, res, next) {
  try {
    const { role } = req.query;
    let where = '1=1';
    const params = [];
    if (role && role !== 'ALL') {
      if (!['PASSENGER', 'DRIVER', 'ADMIN'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role filter' });
      }
      where = 'u.role = ?';
      params.push(role);
    }

    const [rows] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.role, u.is_active,
              u.is_email_verified, u.created_at,
              d.verification_status AS driver_verification_status
       FROM app_users u
       LEFT JOIN drivers d ON d.user_id = u.user_id
       WHERE ${where}
       ORDER BY u.created_at DESC
       LIMIT 300`,
      params
    );
    res.status(200).json({ users: rows });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/users/:userId/toggle-active
// Activates/deactivates any account (passenger, driver, or admin).
// This is separate from driver verification suspension - a deactivated
// account can't log in at all, regardless of role.
// ------------------------------------------------------------------
async function toggleUserActive(req, res, next) {
  try {
    const { userId } = req.params;
    const [[user]] = await pool.query('SELECT user_id, is_active FROM app_users WHERE user_id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const newValue = user.is_active ? 0 : 1;
    await pool.query('UPDATE app_users SET is_active = ? WHERE user_id = ?', [newValue, userId]);

    if (newValue === 0) {
      await notificationService.createNotification(
        userId, 'SYSTEM', 'Account deactivated',
        'Your account has been deactivated by an administrator. Contact support for help.'
      );
    }
    await activityService.logActivity(
      req.user.userId, newValue ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', 'USER', userId
    );

    res.status(200).json({ message: 'User status updated', is_active: !!newValue });
  } catch (err) {
    next(err);
  }
}

// ====================================================================
// 🚕 Rides
// ====================================================================

// ------------------------------------------------------------------
// GET /api/admin/rides?status=ACTIVE|COMPLETED|CANCELLED|ALL
// ------------------------------------------------------------------
async function listRides(req, res, next) {
  try {
    const { status } = req.query;
    let where = '1=1';
    if (status === 'ACTIVE') {
      where = `r.status NOT IN ('RIDE_COMPLETED', 'CANCELLED')`;
    } else if (status === 'COMPLETED') {
      where = `r.status = 'RIDE_COMPLETED'`;
    } else if (status === 'CANCELLED') {
      where = `r.status = 'CANCELLED'`;
    }

    const [rows] = await pool.query(
      `SELECT r.ride_id, r.status, r.ride_type, r.requested_vehicle_type,
              r.distance_km, r.duration_minutes,
              r.requested_at, r.started_at, r.completed_at, r.cancelled_at, r.cancellation_reason,
              pu.full_name AS passenger_name,
              du.full_name AS driver_name,
              pl.formatted_address AS pickup_address,
              dl.formatted_address AS destination_address,
              fc.final_fare, fc.normal_estimated_fare, fc.shared_estimated_fare
       FROM rides r
       JOIN passengers p ON p.passenger_id = r.passenger_id
       JOIN app_users pu ON pu.user_id = p.user_id
       LEFT JOIN drivers d ON d.driver_id = r.driver_id
       LEFT JOIN app_users du ON du.user_id = d.user_id
       JOIN locations pl ON pl.location_id = r.pickup_location_id
       JOIN locations dl ON dl.location_id = r.destination_location_id
       LEFT JOIN fare_calculations fc ON fc.ride_id = r.ride_id
       WHERE ${where}
       ORDER BY r.requested_at DESC
       LIMIT 300`
    );
    res.status(200).json({ rides: rows });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/matching-stats
// Real numbers from the ride_matches table - the AI Matching section
// of the admin menu, showing how the matching engine is actually
// performing, not placeholder text.
// ------------------------------------------------------------------
async function getMatchingStats(req, res, next) {
  try {
    const [[overall]] = await pool.query(
      `SELECT COUNT(*) AS total_matches,
              ROUND(AVG(match_score), 2) AS avg_match_score,
              ROUND(AVG(route_overlap), 2) AS avg_route_overlap,
              ROUND(AVG(pickup_compatibility), 2) AS avg_pickup_compatibility,
              ROUND(AVG(detour_compatibility), 2) AS avg_detour_compatibility
       FROM ride_matches`
    );

    const [byVersion] = await pool.query(
      `SELECT model_version, COUNT(*) AS count, ROUND(AVG(match_score), 2) AS avg_score
       FROM ride_matches GROUP BY model_version ORDER BY count DESC`
    );

    const [[sharedRides]] = await pool.query(
      `SELECT COUNT(*) AS shared_rides_booked
       FROM rides WHERE ride_type = 'SHARED' AND driver_id IS NOT NULL`
    );

    const [recent] = await pool.query(
      `SELECT match_id, ride_id_a, ride_id_b, match_score, model_version, created_at
       FROM ride_matches ORDER BY created_at DESC LIMIT 20`
    );

    res.status(200).json({
      overall: overall || {},
      byModelVersion: byVersion,
      sharedRidesBooked: sharedRides.shared_rides_booked,
      recentMatches: recent,
    });
  } catch (err) {
    next(err);
  }
}

// ====================================================================
// 💰 Payments & Transactions
// ====================================================================

// ------------------------------------------------------------------
// GET /api/admin/payments?status=PENDING|SUCCESS|FAILED|REFUNDED|ALL
// ------------------------------------------------------------------
async function listPayments(req, res, next) {
  try {
    const { status } = req.query;
    let where = '1=1';
    const params = [];
    if (status && status !== 'ALL') {
      if (!['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status filter' });
      }
      where = 'py.status = ?';
      params.push(status);
    }

    const [rows] = await pool.query(
      `SELECT py.payment_id, py.ride_id, py.amount, py.payment_method, py.status,
              py.failed_attempts, py.gateway_order_id, py.gateway_payment_id, py.created_at,
              u.full_name AS passenger_name
       FROM payments py
       JOIN passengers p ON p.passenger_id = py.passenger_id
       JOIN app_users u ON u.user_id = p.user_id
       WHERE ${where}
       ORDER BY py.created_at DESC
       LIMIT 300`,
      params
    );
    res.status(200).json({ payments: rows });
  } catch (err) {
    next(err);
  }
}

// ====================================================================
// 📊 Analytics / Reports overview
// ====================================================================

async function getAnalyticsOverview(req, res, next) {
  try {
    const [[userCounts]] = await pool.query(
      `SELECT
         SUM(role = 'PASSENGER') AS total_passengers,
         SUM(role = 'DRIVER') AS total_drivers
       FROM app_users`
    );

    const [[rideCounts]] = await pool.query(
      `SELECT
         COUNT(*) AS total_rides,
         SUM(status = 'RIDE_COMPLETED') AS completed_rides,
         SUM(status = 'CANCELLED') AS cancelled_rides,
         SUM(status NOT IN ('RIDE_COMPLETED', 'CANCELLED')) AS active_rides,
         SUM(ride_type = 'SHARED') AS shared_rides
       FROM rides`
    );

    const [[revenue]] = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_revenue,
              COALESCE(AVG(amount), 0) AS avg_transaction_value
       FROM payments WHERE status = 'SUCCESS'`
    );

    const [[savings]] = await pool.query(
      `SELECT COALESCE(SUM(estimated_saving), 0) AS total_estimated_savings
       FROM fare_calculations WHERE estimated_saving IS NOT NULL`
    );

    const cancellationRate = rideCounts.total_rides > 0
      ? Number(((rideCounts.cancelled_rides / rideCounts.total_rides) * 100).toFixed(1))
      : 0;

    const [dailyRides] = await pool.query(
      `SELECT DATE(requested_at) AS day, COUNT(*) AS rides
       FROM rides
       WHERE requested_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY DATE(requested_at)
       ORDER BY day ASC`
    );

    res.status(200).json({
      totalPassengers: userCounts.total_passengers || 0,
      totalDrivers: userCounts.total_drivers || 0,
      ...rideCounts,
      cancellationRate,
      totalRevenue: revenue.total_revenue,
      avgTransactionValue: Number(revenue.avg_transaction_value).toFixed(2),
      totalEstimatedSavings: savings.total_estimated_savings,
      dailyRides,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/admin/documents/scan-expiring
// Admin Notifications item #10 ("Expiring documents"). Manually
// triggered (same pattern as the anomaly scan) rather than a silent
// cron job, since this project has no background scheduler - an
// admin clicks "Scan" and gets real notification rows for anything
// expiring within 7 days (a tighter, more urgent window than the
// 30-day dashboard card).
// ------------------------------------------------------------------
async function scanExpiringDocuments(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT dd.document_id, dd.document_type, dd.expiry_date,
              u.full_name AS driverName,
              DATEDIFF(dd.expiry_date, CURDATE()) AS daysLeft
       FROM driver_documents dd
       JOIN drivers d ON d.driver_id = dd.driver_id
       JOIN app_users u ON u.user_id = d.user_id
       WHERE dd.expiry_date IS NOT NULL
         AND dd.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)`
    );

    for (const doc of rows) {
      const label = doc.daysLeft < 0 ? 'has expired' : `expires in ${doc.daysLeft} day${doc.daysLeft === 1 ? '' : 's'}`;
      await notificationService.notifyAdmins(
        'DOCUMENT_EXPIRING',
        'Document expiring soon',
        `${doc.driverName}'s ${doc.document_type.replace('_', ' ')} ${label}.`
      );
    }

    res.status(200).json({ message: 'Scan complete', notified: rows.length });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/activity-log
// Admin Notifications' sibling feature: an audit trail of WHO did
// WHAT, not just what changed. Every write action in this controller
// that affects a driver/vehicle/user/complaint/SOS alert logs here.
// ------------------------------------------------------------------
async function getActivityLog(req, res, next) {
  try {
    const log = await activityService.listActivity();
    res.status(200).json({ log });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/admin/broadcast
// Body: { title, message, audience: 'ALL' | 'PASSENGER' | 'DRIVER' }
// Sends a real SYSTEM notification to every matching active user -
// not a mockup message, an actual row per recipient in `notifications`,
// so it shows up in their real notification bell.
// ------------------------------------------------------------------
async function sendBroadcast(req, res, next) {
  try {
    const { title, message, audience } = req.body;

    if (!title || !title.trim() || !message || !message.trim()) {
      return res.status(400).json({ error: 'title and message are required' });
    }
    const validAudiences = ['ALL', 'PASSENGER', 'DRIVER'];
    if (!validAudiences.includes(audience)) {
      return res.status(400).json({ error: `audience must be one of: ${validAudiences.join(', ')}` });
    }

    const recipientCount = await notificationService.broadcastToAudience(audience, title.trim(), message.trim());
    await activityService.logActivity(
      req.user.userId, 'BROADCAST_SENT', 'BROADCAST', null, `${audience}: "${title.trim()}" to ${recipientCount} user(s)`
    );

    res.status(200).json({ message: 'Broadcast sent', recipients: recipientCount });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/admin/users/invite-admin
// Body: { fullName, email, phone, password }
// Lets an already-authenticated admin create another admin account
// directly, without the ADMIN_SETUP_KEY dance (that hidden bootstrap
// flow is only needed to create the FIRST admin when none exist yet).
// ------------------------------------------------------------------
async function inviteAdmin(req, res, next) {
  try {
    const { fullName, email, phone, password } = req.body;

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ error: 'fullName, email, phone, and password are all required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({ error: 'Phone number must be 10 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const result = await authService.registerAdmin({ fullName, email, phone, password });
    await activityService.logActivity(req.user.userId, 'ADMIN_INVITED', 'USER', result.userId, email);

    res.status(201).json({ message: 'Admin account created', userId: result.userId, email: result.email });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPendingDrivers, getVerificationSummary, getDriverDetails, reviewDocument, updateDriverVerification,
  suspendDriver, reactivateDriver, reviewVehicle,
  listSOSAlerts, updateSOSAlert,
  listComplaints, updateComplaint,
  listExpiringDocuments, scanExpiringDocuments,
  listUsers, toggleUserActive, getUserCounts, getActivityLog, sendBroadcast, inviteAdmin,
  listRides, getMatchingStats,
  listPayments, getAnalyticsOverview,
};