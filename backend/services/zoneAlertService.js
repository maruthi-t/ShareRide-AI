// backend/services/zoneAlertService.js
//
// Automatically broadcasts a warning when a geographic area shows an
// unusually high ride-cancellation rate recently - so passengers get
// a heads-up ("expect delays finding a driver near X") without an
// admin having to notice and send it manually.
//
// How "zone" works without a real zones table: pickup coordinates are
// rounded to 2 decimal places (~1.1km grid cells at Bengaluru's
// latitude). This is a rough approximation, not precise geofencing -
// good enough to group "rides near the same neighborhood" without
// needing a dedicated zones/geofence system.
//
// Dedup/cooldown: reuses admin_activity_log (action_type
// 'AUTO_ZONE_ALERT') to remember which zones were already alerted
// recently, instead of adding a new table just for this.

const { pool } = require('../config/db');
const notificationService = require('./notificationService');
const activityService = require('./adminActivityService');

const LOOKBACK_HOURS = 2;       // only consider rides requested in this recent window
const MIN_RIDES_IN_ZONE = 5;    // ignore zones with too little data to mean anything
const CANCEL_RATE_THRESHOLD = 0.5; // 50%+ cancelled triggers an alert
const COOLDOWN_HOURS = 6;       // don't re-alert the same zone more often than this

// Takes "Ragigudda, Bengaluru, Karnataka, India" -> "Ragigudda" - the
// first comma-separated segment is normally the most specific/local
// part of a geocoded address, which reads better in a short alert
// than the full string.
function toShortAreaName(fullAddress) {
  if (!fullAddress) return 'your area';
  return fullAddress.split(',')[0].trim() || 'your area';
}

async function wasRecentlyAlerted(zoneKey) {
  const [[row]] = await pool.query(
    `SELECT log_id FROM admin_activity_log
     WHERE action_type = 'AUTO_ZONE_ALERT'
       AND details LIKE ?
       AND created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
     LIMIT 1`,
    [`zone:${zoneKey}%`, COOLDOWN_HOURS]
  );
  return !!row;
}

async function checkHighCancellationZones() {
  const [zones] = await pool.query(
    `SELECT
       ROUND(pl.latitude, 2) AS zoneLat,
       ROUND(pl.longitude, 2) AS zoneLng,
       COUNT(*) AS totalCount,
       SUM(r.status = 'CANCELLED') AS cancelledCount,
       MAX(pl.formatted_address) AS sampleAddress
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     WHERE r.requested_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
     GROUP BY ROUND(pl.latitude, 2), ROUND(pl.longitude, 2)
     HAVING totalCount >= ? AND (cancelledCount / totalCount) >= ?`,
    [LOOKBACK_HOURS, MIN_RIDES_IN_ZONE, CANCEL_RATE_THRESHOLD]
  );

  if (zones.length === 0) return { checked: true, alertsSent: 0 };

  // Automated actions still need SOME admin_user_id for the activity
  // log's foreign key - attribute these to whichever admin account
  // was created first, clearly labeled as automatic in the details.
  const [[systemAdmin]] = await pool.query(
    `SELECT user_id FROM app_users WHERE role = 'ADMIN' ORDER BY user_id ASC LIMIT 1`
  );
  if (!systemAdmin) return { checked: true, alertsSent: 0, skipped: 'no admin account exists yet' };

  let alertsSent = 0;

  for (const zone of zones) {
    const zoneKey = `${zone.zoneLat}_${zone.zoneLng}`;
    if (await wasRecentlyAlerted(zoneKey)) continue;

    const areaName = toShortAreaName(zone.sampleAddress);
    const cancelRatePct = Math.round((zone.cancelledCount / zone.totalCount) * 100);

    const title = 'Higher cancellations nearby';
    const message = `We're seeing more ride cancellations than usual near ${areaName} right now (${cancelRatePct}% in the last ${LOOKBACK_HOURS}h). You may experience delays finding a driver - thanks for your patience.`;

    const recipientCount = await notificationService.broadcastToAudience('PASSENGER', title, message);

    await activityService.logActivity(
      systemAdmin.user_id, 'AUTO_ZONE_ALERT', 'BROADCAST', null,
      `zone:${zoneKey} area:${areaName} cancelRate:${cancelRatePct}% recipients:${recipientCount} (automatic)`
    );

    alertsSent += 1;
  }

  return { checked: true, alertsSent };
}

module.exports = { checkHighCancellationZones };