// backend/services/scheduledRideService.js
// Manual CRUD for scheduled rides. The actual "wake up and convert to
// a real ride" automation lives in utils/scheduler.js (a cron job),
// which is what makes this a real feature instead of just storage.

const { pool } = require('../config/db');

function notFound(msg) { const e = new Error(msg); e.status = 404; return e; }
function forbidden(msg) { const e = new Error(msg); e.status = 403; return e; }

async function createScheduledRide(passengerUserId, { pickup, destination, vehicleType, rideType, scheduledDate, scheduledTime }) {
  const [[passengerRow]] = await pool.query('SELECT passenger_id FROM passengers WHERE user_id = ?', [passengerUserId]);
  if (!passengerRow) throw notFound('Passenger profile not found');

  const [pickupResult] = await pool.query(
    `INSERT INTO locations (latitude, longitude, formatted_address) VALUES (?, ?, ?)`,
    [pickup.lat, pickup.lng, pickup.address]
  );
  const [destResult] = await pool.query(
    `INSERT INTO locations (latitude, longitude, formatted_address) VALUES (?, ?, ?)`,
    [destination.lat, destination.lng, destination.address]
  );

  const [result] = await pool.query(
    `INSERT INTO scheduled_rides
       (passenger_id, pickup_location_id, destination_location_id, vehicle_type, ride_type, scheduled_date, scheduled_time, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [passengerRow.passenger_id, pickupResult.insertId, destResult.insertId, vehicleType, rideType, scheduledDate, scheduledTime]
  );

  return { scheduledId: result.insertId };
}

async function listMyScheduledRides(userId) {
  const [rows] = await pool.query(
    `SELECT sr.*, pl.formatted_address AS pickupAddress, dl.formatted_address AS destAddress
     FROM scheduled_rides sr
     JOIN passengers p ON p.passenger_id = sr.passenger_id
     JOIN locations pl ON pl.location_id = sr.pickup_location_id
     JOIN locations dl ON dl.location_id = sr.destination_location_id
     WHERE p.user_id = ?
     ORDER BY sr.scheduled_date, sr.scheduled_time`,
    [userId]
  );
  return rows;
}

async function cancelScheduledRide(scheduledId, userId) {
  const [[owner]] = await pool.query(
    `SELECT p.user_id FROM scheduled_rides sr JOIN passengers p ON p.passenger_id = sr.passenger_id WHERE sr.scheduled_id = ?`,
    [scheduledId]
  );
  if (!owner) throw notFound('Scheduled ride not found');
  if (owner.user_id !== userId) throw forbidden('You do not have permission to cancel this scheduled ride');

  await pool.query(`UPDATE scheduled_rides SET status = 'CANCELLED' WHERE scheduled_id = ?`, [scheduledId]);
}

module.exports = { createScheduledRide, listMyScheduledRides, cancelScheduledRide };