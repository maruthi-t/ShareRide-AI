// backend/services/ratingService.js
// Ratings are only allowed on COMPLETED rides, only between the two
// actual participants (passenger <-> driver), and averages are always
// computed live from real ratings rows - never a stored/hardcoded number.

const { pool } = require('../config/db');
const notificationService = require('./notificationService');

function badRequest(msg) { const e = new Error(msg); e.status = 400; return e; }
function forbidden(msg) { const e = new Error(msg); e.status = 403; return e; }
function notFound(msg) { const e = new Error(msg); e.status = 404; return e; }

async function submitRating(rideId, ratedByUserId, { ratedUserId, stars, reviewText }) {
  if (stars < 1 || stars > 5) throw badRequest('stars must be between 1 and 5');

  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');
  if (ride.status !== 'RIDE_COMPLETED') throw badRequest('Can only rate completed rides');

  const [[passengerOwner]] = await pool.query('SELECT user_id FROM passengers WHERE passenger_id = ?', [ride.passenger_id]);
  let driverOwnerId = null;
  if (ride.driver_id) {
    const [[d]] = await pool.query('SELECT user_id FROM drivers WHERE driver_id = ?', [ride.driver_id]);
    driverOwnerId = d ? d.user_id : null;
  }
  const participantIds = [passengerOwner.user_id, driverOwnerId].filter(Boolean);

  if (!participantIds.includes(ratedByUserId)) {
    throw forbidden('You did not participate in this ride');
  }
  if (!participantIds.includes(ratedUserId) || ratedUserId === ratedByUserId) {
    throw badRequest('ratedUserId must be the other participant in this ride');
  }

  const [result] = await pool.query(
    `INSERT INTO ratings (ride_id, rated_by_user_id, rated_user_id, stars) VALUES (?, ?, ?, ?)`,
    [rideId, ratedByUserId, ratedUserId, stars]
  );
  const ratingId = result.insertId;

  if (reviewText) {
    await pool.query(`INSERT INTO reviews (rating_id, review_text) VALUES (?, ?)`, [ratingId, reviewText]);
  }

  // If the rated user is a driver, recompute their average_rating
  // from the REAL ratings table - never incremented/decremented manually.
  const [[ratedDriver]] = await pool.query('SELECT driver_id FROM drivers WHERE user_id = ?', [ratedUserId]);
  if (ratedDriver) {
    await pool.query(
      `UPDATE drivers SET average_rating = (
         SELECT AVG(r.stars) FROM ratings r WHERE r.rated_user_id = ?
       ) WHERE driver_id = ?`,
      [ratedUserId, ratedDriver.driver_id]
    );
  }

  await notificationService.createNotification(ratedUserId, 'SYSTEM', 'New rating received', `You received a ${stars}-star rating.`);

  return { ratingId };
}

async function getRatingsForUser(userId) {
  const [rows] = await pool.query(
    `SELECT r.rating_id, r.stars, r.created_at, rv.review_text, u.full_name AS ratedByName
     FROM ratings r
     LEFT JOIN reviews rv ON rv.rating_id = r.rating_id
     JOIN app_users u ON u.user_id = r.rated_by_user_id
     WHERE r.rated_user_id = ?
     ORDER BY r.created_at DESC`,
    [userId]
  );

  const [[avgRow]] = await pool.query(
    `SELECT AVG(stars) AS avgRating, COUNT(*) AS totalRatings FROM ratings WHERE rated_user_id = ?`,
    [userId]
  );

  return {
    averageRating: avgRow.avgRating ? +parseFloat(avgRow.avgRating).toFixed(2) : null,
    totalRatings: avgRow.totalRatings,
    ratings: rows,
  };
}

module.exports = { submitRating, getRatingsForUser };