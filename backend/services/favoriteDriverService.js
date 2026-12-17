// backend/services/favoriteDriverService.js

const { pool } = require('../config/db');

async function listFavorites(passengerUserId) {
  const [rows] = await pool.query(
    `SELECT f.favorite_id, f.created_at, u.user_id AS driverUserId, u.full_name AS driverName,
            d.average_rating, d.total_rides, v.vehicle_model, v.vehicle_number
     FROM favorite_drivers f
     JOIN app_users u ON u.user_id = f.driver_user_id
     LEFT JOIN drivers d ON d.user_id = u.user_id
     LEFT JOIN vehicles v ON v.driver_id = d.driver_id
     WHERE f.passenger_user_id = ?
     ORDER BY f.created_at DESC`,
    [passengerUserId]
  );
  return rows;
}

async function addFavorite(passengerUserId, driverUserId) {
  await pool.query(
    `INSERT IGNORE INTO favorite_drivers (passenger_user_id, driver_user_id) VALUES (?, ?)`,
    [passengerUserId, driverUserId]
  );
}

async function removeFavorite(passengerUserId, driverUserId) {
  await pool.query(
    `DELETE FROM favorite_drivers WHERE passenger_user_id = ? AND driver_user_id = ?`,
    [passengerUserId, driverUserId]
  );
}

module.exports = { listFavorites, addFavorite, removeFavorite };
