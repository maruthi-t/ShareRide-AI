// backend/services/savedPlacesService.js

const { pool } = require('../config/db');

async function listSavedPlaces(userId) {
  const [rows] = await pool.query(
    `SELECT place_id, label, formatted_address, latitude, longitude, created_at
     FROM saved_places WHERE user_id = ? ORDER BY created_at ASC`,
    [userId]
  );
  return rows;
}

async function addSavedPlace(userId, { label, formattedAddress, latitude, longitude }) {
  const [result] = await pool.query(
    `INSERT INTO saved_places (user_id, label, formatted_address, latitude, longitude)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, label, formattedAddress, latitude, longitude]
  );
  return { placeId: result.insertId, label, formattedAddress, latitude, longitude };
}

async function deleteSavedPlace(userId, placeId) {
  await pool.query('DELETE FROM saved_places WHERE place_id = ? AND user_id = ?', [placeId, userId]);
}

module.exports = { listSavedPlaces, addSavedPlace, deleteSavedPlace };
