// backend/utils/scheduler.js
//
// Runs every minute. Does two things, both against REAL data:
//   1. Sends a reminder notification 30 minutes before a scheduled ride
//      (only once - guarded by reminder_sent, see migration_03).
//   2. When the scheduled time arrives, automatically converts the
//      scheduled ride into a real ride booking by calling the exact
//      same rideService.createRide() used for on-demand bookings -
//      so scheduled rides get real distance/fare/matching too.

const cron = require('node-cron');
const { pool } = require('../config/db');
const rideService = require('../services/rideService');
const notificationService = require('../services/notificationService');
const zoneAlertService = require('../services/zoneAlertService');

async function processScheduledRides() {
  // ---- Step 1: send 30-minute reminders ----
  const [dueForReminder] = await pool.query(
    `SELECT sr.*, pl.formatted_address AS pickupAddress
     FROM scheduled_rides sr
     JOIN locations pl ON pl.location_id = sr.pickup_location_id
     WHERE sr.status IN ('PENDING', 'CONFIRMED') AND sr.reminder_sent = 0
       AND TIMESTAMP(sr.scheduled_date, sr.scheduled_time) <= DATE_ADD(NOW(), INTERVAL 30 MINUTE)
       AND TIMESTAMP(sr.scheduled_date, sr.scheduled_time) > NOW()`
  );

  for (const sr of dueForReminder) {
    const [[passenger]] = await pool.query(
      `SELECT u.user_id FROM passengers p JOIN app_users u ON u.user_id = p.user_id WHERE p.passenger_id = ?`,
      [sr.passenger_id]
    );
    if (passenger) {
      await notificationService.createNotification(
        passenger.user_id, 'SCHEDULED_REMINDER', 'Upcoming scheduled ride',
        `Your scheduled ride from ${sr.pickupAddress} is coming up in about 30 minutes.`
      );
    }
    await pool.query('UPDATE scheduled_rides SET reminder_sent = 1 WHERE scheduled_id = ?', [sr.scheduled_id]);
  }

  // ---- Step 2: convert due scheduled rides into real rides ----
  const [dueNow] = await pool.query(
    `SELECT sr.*, pl.latitude AS pickupLat, pl.longitude AS pickupLng, pl.formatted_address AS pickupAddress,
            dl.latitude AS destLat, dl.longitude AS destLng, dl.formatted_address AS destAddress
     FROM scheduled_rides sr
     JOIN locations pl ON pl.location_id = sr.pickup_location_id
     JOIN locations dl ON dl.location_id = sr.destination_location_id
     WHERE sr.status IN ('PENDING', 'CONFIRMED')
       AND TIMESTAMP(sr.scheduled_date, sr.scheduled_time) <= NOW()`
  );

  for (const sr of dueNow) {
    const [[passenger]] = await pool.query(
      `SELECT u.user_id FROM passengers p JOIN app_users u ON u.user_id = p.user_id WHERE p.passenger_id = ?`,
      [sr.passenger_id]
    );
    if (!passenger) continue;

    try {
      await rideService.createRide({
        passengerUserId: passenger.user_id,
        pickup: { lat: sr.pickupLat, lng: sr.pickupLng, address: sr.pickupAddress },
        destination: { lat: sr.destLat, lng: sr.destLng, address: sr.destAddress },
        vehicleType: sr.vehicle_type,
        rideType: sr.ride_type,
      });
      await pool.query('UPDATE scheduled_rides SET status = ? WHERE scheduled_id = ?', ['CONVERTED_TO_RIDE', sr.scheduled_id]);
    } catch (err) {
      // Don't crash the whole cron run if ONE scheduled ride fails
      // (e.g. OSRM temporarily unreachable) - log and continue to the next.
      console.error(`Failed to convert scheduled ride ${sr.scheduled_id}:`, err.message);
    }
  }
}

function startScheduler() {
  // Cron syntax '* * * * *' = every minute
  cron.schedule('* * * * *', () => {
    processScheduledRides().catch((err) => console.error('Scheduler run failed:', err.message));
  });
  console.log('⏰ Scheduled ride cron job started (checks every minute)');

  // Every 15 minutes: check for zones with unusually high cancellation
  // rates and auto-broadcast a heads-up to passengers (see
  // zoneAlertService.js). Runs independently of the ride-scheduling
  // job above - a failure here should never block scheduled rides.
  cron.schedule('*/15 * * * *', () => {
    zoneAlertService.checkHighCancellationZones().catch((err) =>
      console.error('Zone cancellation alert check failed:', err.message)
    );
  });
  console.log('📢 Zone cancellation alert job started (checks every 15 minutes)');
}

module.exports = { startScheduler, processScheduledRides };