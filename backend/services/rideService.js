// backend/services/rideService.js
//
// The central ride booking module. Ties together everything built so
// far: mapService (real distance/route), fareService (real pricing),
// matchingService (real AI compatibility scoring), and notificationService.
//
// This is what finally puts real rows into `rides`, `ride_matches`,
// and `fare_calculations` - unlocking real (non-empty) data for the
// matching, fare, and anomaly detection endpoints built in earlier steps.

const { pool } = require('../config/db');
const mapService = require('./mapService');
const fareService = require('./fareService');
const matchingService = require('./matchingService');
const notificationService = require('./notificationService');
const couponService = require('./couponService');

const MATCH_SCORE_THRESHOLD = 60; // below this, two rides aren't considered compatible enough to suggest

// A short local hop (e.g. 2km) and a long cross-city trip (e.g. 40km)
// can still score a high route_overlap if their EARLY route direction
// happens to point the same way, even though they're not remotely a
// good real-world match - route_overlap alone doesn't account for
// how far apart the two trip LENGTHS are. This guard rejects a
// candidate outright if one trip is more than this many times longer
// than the other, regardless of how well the direction vectors align.
const MAX_TRIP_DISTANCE_RATIO = 2.5;

// Real-world fare add-ons (see fareService.js for base/distance/time
// pricing and surge):
const FREE_WAIT_MINUTES = 3;       // grace period before waiting is charged
const WAIT_FEE_PER_MINUTE = 2;     // charged for every minute past the grace period
const PASSENGER_CANCELLATION_FEE = 30; // charged if a passenger cancels after a driver has already committed (DRIVER_ASSIGNED or later)

const ALLOWED_TRANSITIONS = {
  REQUESTED: ['MATCHING', 'CANCELLED'],
  MATCHING: ['MATCH_FOUND', 'CANCELLED'],
  MATCH_FOUND: ['DRIVER_ASSIGNED', 'CANCELLED'],
  DRIVER_ASSIGNED: ['DRIVER_ARRIVING', 'CANCELLED'],
  DRIVER_ARRIVING: ['DRIVER_ARRIVED', 'CANCELLED'],
  DRIVER_ARRIVED: ['RIDE_STARTED', 'CANCELLED'],
  RIDE_STARTED: ['RIDE_COMPLETED'],
  RIDE_COMPLETED: [],
  CANCELLED: [],
};

function notFound(msg) { const e = new Error(msg); e.status = 404; return e; }
function badRequest(msg) { const e = new Error(msg); e.status = 400; return e; }
function forbidden(msg) { const e = new Error(msg); e.status = 403; return e; }
function conflict(msg) { const e = new Error(msg); e.status = 409; return e; }

// ---- Shared-trip helpers -----------------------------------------------
const OPEN_FOR_MATCH = ['REQUESTED', 'MATCHING'];
const MATCH_REQUEST_TTL_MINUTES = 2; // B has this long to answer A's request

// "170 21st Main Road, 560 078 Bengaluru, Karnataka, India" -> "170 21st Main Road, 560 078 Bengaluru"
// Used so a co-passenger only sees an area-level location before the trip is confirmed.
function areaOf(address) {
  if (!address) return '';
  return String(address).split(',').slice(0, 2).map((s) => s.trim()).join(', ');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const dLat = toRad(lat2) - toRad(lat1);
  const dLng = toRad(lng2) - toRad(lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Pickup order is calculated, not hard-coded: from the driver's position (or the
// first passenger's pickup if the driver position is unknown) go to the nearest
// pickup first, then drop whoever is nearest to the last stop. All pickups happen
// before any drop, so a passenger is never dropped before they are picked up.
function buildStopOrder(passengers, startPos) {
  const stops = [];
  let cur = startPos && startPos.lat != null && startPos.lng != null
    ? { lat: Number(startPos.lat), lng: Number(startPos.lng) } : null;

  const pickNearest = (list, latKey, lngKey) => {
    if (!cur) return list.shift();
    let bestIdx = 0; let best = Infinity;
    list.forEach((p, i) => {
      const d = haversineKm(cur.lat, cur.lng, p[latKey], p[lngKey]);
      if (d < best) { best = d; bestIdx = i; }
    });
    return list.splice(bestIdx, 1)[0];
  };

  const toPick = passengers.slice();
  while (toPick.length) {
    const p = pickNearest(toPick, 'pickupLat', 'pickupLng');
    stops.push({ type: 'PICKUP', passengerId: p.passengerId, label: p.label, name: p.name, address: p.pickupAddress });
    cur = { lat: Number(p.pickupLat), lng: Number(p.pickupLng) };
  }
  const toDrop = passengers.slice();
  while (toDrop.length) {
    const p = pickNearest(toDrop, 'destLat', 'destLng');
    stops.push({ type: 'DROP', passengerId: p.passengerId, label: p.label, name: p.name, address: p.destAddress });
    cur = { lat: Number(p.destLat), lng: Number(p.destLng) };
  }
  return stops;
}

// Everyone on a (shared) trip, with their own pickup/drop and own fare.
async function getTripPassengers(rideId) {
  const [rows] = await pool.query(
    `SELECT rp.passenger_id, rp.fare_amount, rp.payment_status, rp.pickup_status,
            u.user_id AS userId, u.full_name AS name, u.phone,
            pl.formatted_address AS pickupAddress, pl.latitude AS pickupLat, pl.longitude AS pickupLng,
            dl.formatted_address AS destAddress, dl.latitude AS destLat, dl.longitude AS destLng,
            fc.shared_estimated_fare, fc.normal_estimated_fare
     FROM ride_passengers rp
     JOIN passengers p ON p.passenger_id = rp.passenger_id
     JOIN app_users u ON u.user_id = p.user_id
     JOIN rides sr ON sr.ride_id = COALESCE(rp.source_ride_id, rp.ride_id)
     JOIN locations pl ON pl.location_id = sr.pickup_location_id
     JOIN locations dl ON dl.location_id = sr.destination_location_id
     LEFT JOIN fare_calculations fc ON fc.ride_id = sr.ride_id
     WHERE rp.ride_id = ?
     ORDER BY rp.ride_passenger_id ASC`,
    [rideId]
  );
  return rows.map((r, idx) => ({
    passengerId: r.passenger_id,
    userId: r.userId,
    label: String.fromCharCode(65 + idx),
    name: r.name,
    phone: r.phone,
    pickupAddress: r.pickupAddress,
    destAddress: r.destAddress,
    pickupLat: Number(r.pickupLat), pickupLng: Number(r.pickupLng),
    destLat: Number(r.destLat), destLng: Number(r.destLng),
    // Whole rupees, so the per-passenger fares always add up exactly to the total.
    fare: Math.round(Number(r.fare_amount != null ? r.fare_amount : (r.shared_estimated_fare ?? r.normal_estimated_fare ?? 0))),
    paymentStatus: r.payment_status,
    pickupStatus: r.pickup_status,
  }));
}

// Adds passengers[], totalFare and stopOrder to every SHARED ride that has a
// confirmed group. viewer = 'DRIVER' (full details) or 'PASSENGER' (no phones,
// no other passenger's address).
async function attachTripInfo(rides, { viewer, driverPos, viewerUserId } = {}) {
  for (const r of rides) {
    if (r.ride_type !== 'SHARED') continue;
    const passengers = await getTripPassengers(r.ride_id);
    if (passengers.length < 2) continue;
    r.totalFare = +passengers.reduce((s, p) => s + p.fare, 0).toFixed(2);
    if (viewer === 'DRIVER') {
      r.passengers = passengers;
      r.stopOrder = buildStopOrder(passengers, driverPos);
    } else {
      r.passengers = passengers.map((p) => ({
        label: p.label,
        name: p.userId === viewerUserId ? p.name : String(p.name).split(' ')[0],
        isMe: p.userId === viewerUserId,
        fare: p.fare,
        paymentStatus: p.paymentStatus,
      }));
    }
  }
  return rides;
}

// A request nobody answered goes back to being a normal suggestion, so the
// passenger who sent it can pick again and the other passenger is unlocked.
async function expireStaleMatchRequests() {
  await pool.query(
    `UPDATE ride_matches SET status = 'SUGGESTED', requested_by_ride_id = NULL, expires_at = NULL
     WHERE status = 'PENDING' AND expires_at IS NOT NULL AND expires_at < NOW()`
  );
}

async function getRideOwnerUserId(rideId) {
  const [[row]] = await pool.query(
    `SELECT p.user_id FROM rides r JOIN passengers p ON p.passenger_id = r.passenger_id WHERE r.ride_id = ?`,
    [rideId]
  );
  return row ? row.user_id : null;
}

function minutesSinceMidnight(date) {
  const d = new Date(date);
  return d.getHours() * 60 + d.getMinutes();
}

function toMatchPayload(rideRow) {
  return {
    pickupLat: rideRow.pickupLat,
    pickupLng: rideRow.pickupLng,
    destLat: rideRow.destLat,
    destLng: rideRow.destLng,
    requestedTimeMinutes: minutesSinceMidnight(rideRow.requested_at),
  };
}

// ------------------------------------------------------------------
// CREATE RIDE - the entry point of the whole booking flow.
// ------------------------------------------------------------------
async function createRide({ passengerUserId, pickup, destination, vehicleType, rideType, couponCode }) {
  if (vehicleType === 'BIKE' && rideType === 'SHARED') {
    throw badRequest('Bike rides can only be booked as a normal ride');
  }
  const [[passengerRow]] = await pool.query(
    'SELECT passenger_id FROM passengers WHERE user_id = ?', [passengerUserId]
  );
  if (!passengerRow) throw notFound('Passenger profile not found');
  const passengerId = passengerRow.passenger_id;

  // Real distance/duration from OSRM (Step 7) - computed BEFORE the
  // transaction so a bad route doesn't leave a half-written ride.
  const { distanceKm, durationMinutes } = await mapService.getRoute(
    pickup.lat, pickup.lng, destination.lat, destination.lng
  );
  const fare = await fareService.estimateFare({
    pickupLat: pickup.lat, pickupLng: pickup.lng,
    destLat: destination.lat, destLng: destination.lng,
    vehicleType,
  });

  // Coupon is validated BEFORE the transaction (same reasoning as the
  // route/fare calls above) - a bad code should fail the whole booking
  // cleanly, not leave a half-written ride behind.
  let appliedCoupon = null;
  if (couponCode) {
    const fareBeingCharged = rideType === 'SHARED' ? fare.sharedEstimatedFare : fare.normalEstimatedFare;
    appliedCoupon = await couponService.validateCoupon(couponCode, passengerUserId, fareBeingCharged);
  }

  const connection = await pool.getConnection();
  let rideId;
  try {
    await connection.beginTransaction();

    const [pickupResult] = await connection.query(
      `INSERT INTO locations (latitude, longitude, formatted_address) VALUES (?, ?, ?)`,
      [pickup.lat, pickup.lng, pickup.address]
    );
    const [destResult] = await connection.query(
      `INSERT INTO locations (latitude, longitude, formatted_address) VALUES (?, ?, ?)`,
      [destination.lat, destination.lng, destination.address]
    );

    const [rideResult] = await connection.query(
      `INSERT INTO rides (passenger_id, pickup_location_id, destination_location_id,
                           ride_type, requested_vehicle_type, status, distance_km, duration_minutes)
       VALUES (?, ?, ?, ?, ?, 'REQUESTED', ?, ?)`,
      [passengerId, pickupResult.insertId, destResult.insertId, rideType, vehicleType, distanceKm, durationMinutes]
    );
    rideId = rideResult.insertId;

    await connection.query(
      `INSERT INTO fare_calculations
         (ride_id, base_fare, distance_fare, time_fare, normal_estimated_fare, shared_estimated_fare, estimated_saving, coupon_id, discount_amount, surge_multiplier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [rideId, fare.breakdown.baseFare, fare.breakdown.distanceFare, fare.breakdown.timeFare,
       fare.normalEstimatedFare, fare.sharedEstimatedFare, fare.estimatedSaving,
       appliedCoupon ? appliedCoupon.couponId : null, appliedCoupon ? appliedCoupon.discountAmount : 0,
       fare.surge?.multiplier || 1.0]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  if (appliedCoupon) {
    await couponService.recordRedemption(appliedCoupon.couponId, passengerUserId, rideId, appliedCoupon.discountAmount);
    // Real event the "Offers & promotions" Settings toggle gates -
    // fires only when a coupon is actually applied, with the real
    // discount amount, not a generic marketing blast.
    await notificationService.createNotification(
      passengerUserId, 'PROMOTION', 'Coupon applied',
      `You saved ₹${Number(appliedCoupon.discountAmount).toFixed(0)} with code ${appliedCoupon.code || 'your coupon'} on this ride.`
    );
  }

  await notificationService.createNotification(
    passengerUserId, 'SYSTEM', 'Ride requested',
    `Your ${rideType.toLowerCase()} ride request has been created.`
  );

  let matches = [];
  if (rideType === 'SHARED') {
    matches = await findAndSaveMatches(rideId);
  }

  return { rideId, distanceKm, durationMinutes, fare, appliedCoupon, matchesFound: matches.length, matches };
}

// ------------------------------------------------------------------
// Runs real AI matching (Step 8) against other open shared-ride
// requests, saves qualifying matches into ride_matches.
// ------------------------------------------------------------------
async function findAndSaveMatches(newRideId) {
  const [[newRide]] = await pool.query(
    `SELECT r.*, pl.latitude AS pickupLat, pl.longitude AS pickupLng,
            dl.latitude AS destLat, dl.longitude AS destLng
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     WHERE r.ride_id = ?`,
    [newRideId]
  );

  const [candidates] = await pool.query(
    `SELECT r.*, pl.latitude AS pickupLat, pl.longitude AS pickupLng,
            dl.latitude AS destLat, dl.longitude AS destLng
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     WHERE r.ride_type = 'SHARED' AND r.status IN ('REQUESTED', 'MATCHING')
       AND r.ride_id != ? AND r.driver_id IS NULL AND r.requested_vehicle_type = ?
       AND r.requested_vehicle_type <> 'BIKE'
       AND r.ride_id NOT IN (
         SELECT ride_id_a FROM ride_matches WHERE status IN ('PENDING','ACCEPTED')
         UNION SELECT ride_id_b FROM ride_matches WHERE status IN ('PENDING','ACCEPTED')
       )`,
    [newRideId, newRide.requested_vehicle_type]
  );

  const savedMatches = [];
  for (const candidate of candidates) {
    // Trip-length guard: reject outright if one trip is more than
    // MAX_TRIP_DISTANCE_RATIO times longer than the other, before
    // even bothering to call the ML service - a 2km hop should never
    // be offered a 40km trip as a "shared ride" just because their
    // early route direction overlaps.
    const distA = Number(newRide.distance_km);
    const distB = Number(candidate.distance_km);
    if (distA > 0 && distB > 0) {
      const ratio = Math.max(distA, distB) / Math.min(distA, distB);
      if (ratio > MAX_TRIP_DISTANCE_RATIO) continue;
    }

    const result = await matchingService.calculateMatchScore(
      toMatchPayload(newRide), toMatchPayload(candidate)
    );

    if (result.matchScore >= MATCH_SCORE_THRESHOLD) {
      await pool.query(
        `INSERT INTO ride_matches
           (ride_id_a, ride_id_b, match_score, pickup_compatibility, route_overlap,
            time_compatibility, destination_similarity, detour_compatibility,
            pickup_distance_km, detour_extra_km, model_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newRideId, candidate.ride_id, result.matchScore,
         result.factors.pickupCompatibility, result.factors.routeOverlap,
         result.factors.timeCompatibility, result.factors.destinationSimilarity,
         result.factors.detourCompatibility,
         result.rawMetrics.pickupDistanceKm, result.rawMetrics.detourExtraKm,
         result.modelVersion]
      );
      savedMatches.push({ candidateRideId: candidate.ride_id, ...result });
    }
  }

  if (savedMatches.length > 0) {
    await pool.query(`UPDATE rides SET status = 'MATCHING' WHERE ride_id = ?`, [newRideId]);
  }

  return savedMatches;
}

// ------------------------------------------------------------------
// Returns each candidate match plus the *other* ride's estimated fare,
// so the passenger-facing comparison card can show a real number, not
// just percentages. Deliberately does NOT return the other passenger's
// name/contact info here - matches are shown before either side has
// agreed to share a ride, so we keep it to "Passenger" + the numbers
// that actually matter for deciding whether to share.
// ------------------------------------------------------------------
async function getRideMatches(rideId) {
  await expireStaleMatchRequests();
  const [rows] = await pool.query(
    `SELECT m.*, CASE WHEN m.ride_id_a = ? THEN m.ride_id_b ELSE m.ride_id_a END AS otherRideId,
            TIMESTAMPDIFF(SECOND, NOW(), m.expires_at) AS secondsLeft,
            fc.normal_estimated_fare AS otherRideEstimatedFare,
            fc.shared_estimated_fare AS otherRideSharedFare
     FROM ride_matches m
     JOIN rides orr ON orr.ride_id = CASE WHEN m.ride_id_a = ? THEN m.ride_id_b ELSE m.ride_id_a END
     LEFT JOIN fare_calculations fc ON fc.ride_id = orr.ride_id
     WHERE (m.ride_id_a = ? OR m.ride_id_b = ?)
       AND (m.status = 'SUGGESTED' OR (m.status = 'PENDING' AND m.requested_by_ride_id = ?))
       AND orr.status IN ('REQUESTED', 'MATCHING')
     ORDER BY m.match_score DESC`,
    [rideId, rideId, rideId, rideId, rideId]
  );
  return rows;
}

// ------------------------------------------------------------------
// Passenger confirms joining a suggested match. Merges the two ride
// requests: both passengers end up in ride_passengers of the primary
// ride; the other ride is marked CANCELLED with a clear reason.
// ------------------------------------------------------------------
// ------------------------------------------------------------------
// STEP 1 - Passenger A picks ONE co-passenger and sends a request.
// Nothing is merged yet. B is locked (cannot receive another request)
// until B answers or the request expires.
// ------------------------------------------------------------------
async function requestMatch(rideId, matchId, requestingUserId) {
  await expireStaleMatchRequests();
  const myRideId = Number(rideId);

  const [[match]] = await pool.query('SELECT * FROM ride_matches WHERE match_id = ?', [matchId]);
  if (!match) throw notFound('Match not found');
  if (match.ride_id_a !== myRideId && match.ride_id_b !== myRideId) {
    throw badRequest('This match does not belong to the specified ride');
  }
  const otherRideId = match.ride_id_a === myRideId ? match.ride_id_b : match.ride_id_a;

  const ownerUserId = await getRideOwnerUserId(myRideId);
  if (ownerUserId !== requestingUserId) throw forbidden('You do not have permission to send this request');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const ids = [myRideId, otherRideId].sort((a, b) => a - b);
    const [locked] = await connection.query(
      'SELECT ride_id, status FROM rides WHERE ride_id IN (?, ?) ORDER BY ride_id FOR UPDATE', ids
    );
    const mine = locked.find((r) => r.ride_id === myRideId);
    const other = locked.find((r) => r.ride_id === otherRideId);
    if (!mine || !other) throw notFound('Ride not found');
    if (!OPEN_FOR_MATCH.includes(mine.status)) throw badRequest('Your ride is no longer open for matching');
    if (!OPEN_FOR_MATCH.includes(other.status)) throw conflict('That passenger is no longer available. Please pick another match.');

    const [[fresh]] = await connection.query('SELECT status FROM ride_matches WHERE match_id = ? FOR UPDATE', [matchId]);
    if (fresh.status !== 'SUGGESTED') throw badRequest(`This match can't be requested (status: ${fresh.status})`);

    const [busyMine] = await connection.query(
      `SELECT match_id FROM ride_matches WHERE status = 'PENDING' AND (ride_id_a = ? OR ride_id_b = ?) LIMIT 1`,
      [myRideId, myRideId]
    );
    if (busyMine.length) throw badRequest('You already have a pending co-passenger request. Wait for the reply or cancel it first.');

    const [busyOther] = await connection.query(
      `SELECT match_id FROM ride_matches WHERE status = 'PENDING' AND (ride_id_a = ? OR ride_id_b = ?) LIMIT 1`,
      [otherRideId, otherRideId]
    );
    if (busyOther.length) throw conflict('That passenger is already answering another request. Please pick someone else.');

    await connection.query(
      `UPDATE ride_matches
       SET status = 'PENDING', requested_by_ride_id = ?, expires_at = DATE_ADD(NOW(), INTERVAL ? MINUTE)
       WHERE match_id = ?`,
      [myRideId, MATCH_REQUEST_TTL_MINUTES, matchId]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  const otherUserId = await getRideOwnerUserId(otherRideId);
  const [[requester]] = await pool.query('SELECT full_name FROM app_users WHERE user_id = ?', [requestingUserId]);
  await notificationService.createNotification(
    otherUserId, 'MATCH_FOUND', 'Co-passenger request',
    `${String(requester?.full_name || 'A passenger').split(' ')[0]} wants to share a ride with you. Open your dashboard to accept or decline within ${MATCH_REQUEST_TTL_MINUTES} minutes.`
  );

  return { matchId: Number(matchId), status: 'PENDING', expiresInSeconds: MATCH_REQUEST_TTL_MINUTES * 60 };
}

// A changes their mind while waiting - B is freed and A can choose again.
async function cancelMatchRequest(rideId, userId) {
  const ownerUserId = await getRideOwnerUserId(rideId);
  if (ownerUserId !== userId) throw forbidden('You do not have permission to cancel this request');
  const [result] = await pool.query(
    `UPDATE ride_matches SET status = 'SUGGESTED', requested_by_ride_id = NULL, expires_at = NULL
     WHERE status = 'PENDING' AND requested_by_ride_id = ?`,
    [rideId]
  );
  return { cancelled: result.affectedRows > 0 };
}

// ------------------------------------------------------------------
// STEP 2 - What passenger B sees: requests waiting for an answer.
// Only area-level locations, never a phone number.
// ------------------------------------------------------------------
async function getIncomingMatchRequests(userId) {
  await expireStaleMatchRequests();
  const [rows] = await pool.query(
    `SELECT m.match_id, m.match_score, m.route_overlap, m.pickup_distance_km,
            TIMESTAMPDIFF(SECOND, NOW(), m.expires_at) AS secondsLeft,
            rq.ride_id AS requesterRideId, mr.ride_id AS myRideId,
            ru.user_id AS requesterUserId, ru.full_name AS requesterName,
            rpl.formatted_address AS requesterPickup, rdl.formatted_address AS requesterDrop,
            mfc.shared_estimated_fare AS myFare, mfc.normal_estimated_fare AS myNormalFare
     FROM ride_matches m
     JOIN rides rq ON rq.ride_id = m.requested_by_ride_id
     JOIN rides mr ON mr.ride_id = CASE WHEN m.ride_id_a = m.requested_by_ride_id THEN m.ride_id_b ELSE m.ride_id_a END
     JOIN passengers mp ON mp.passenger_id = mr.passenger_id
     JOIN passengers rpp ON rpp.passenger_id = rq.passenger_id
     JOIN app_users ru ON ru.user_id = rpp.user_id
     JOIN locations rpl ON rpl.location_id = rq.pickup_location_id
     JOIN locations rdl ON rdl.location_id = rq.destination_location_id
     LEFT JOIN fare_calculations mfc ON mfc.ride_id = mr.ride_id
     WHERE m.status = 'PENDING' AND m.expires_at > NOW()
       AND mp.user_id = ? AND mr.status IN ('REQUESTED', 'MATCHING')
     ORDER BY m.match_id ASC`,
    [userId]
  );

  const result = [];
  for (const r of rows) {
    const [[rating]] = await pool.query(
      'SELECT AVG(stars) AS average, COUNT(*) AS cnt FROM ratings WHERE rated_user_id = ?', [r.requesterUserId]
    );
    result.push({
      matchId: r.match_id,
      secondsLeft: Math.max(0, Number(r.secondsLeft) || 0),
      requesterName: String(r.requesterName).split(' ')[0],
      requesterRating: rating && rating.cnt > 0 ? +Number(rating.average).toFixed(1) : null,
      requesterRatingCount: rating ? Number(rating.cnt) : 0,
      requesterPickup: areaOf(r.requesterPickup),
      requesterDrop: areaOf(r.requesterDrop),
      routeOverlap: r.route_overlap != null ? Number(r.route_overlap) : null,
      matchScore: r.match_score != null ? Number(r.match_score) : null,
      myFare: r.myFare != null ? Math.round(Number(r.myFare)) : (r.myNormalFare != null ? Math.round(Number(r.myNormalFare)) : null),
    });
  }
  return result;
}

// ------------------------------------------------------------------
// STEP 3 - B answers. ACCEPT creates the shared trip: ONE ride (A's)
// holds both passengers in ride_passengers, each with their own
// source ride and own fare. B's separate ride is closed as "merged".
// ------------------------------------------------------------------
async function respondToMatchRequest(matchId, userId, action) {
  if (!['accept', 'decline'].includes(action)) throw badRequest('action must be accept or decline');
  await expireStaleMatchRequests();

  const [[match]] = await pool.query('SELECT * FROM ride_matches WHERE match_id = ?', [matchId]);
  if (!match) throw notFound('Request not found');
  if (match.status !== 'PENDING') {
    throw badRequest('This request is no longer active (it may have expired or been cancelled).');
  }

  const requesterRideId = match.requested_by_ride_id;
  const targetRideId = match.ride_id_a === requesterRideId ? match.ride_id_b : match.ride_id_a;

  const targetOwnerUserId = await getRideOwnerUserId(targetRideId);
  if (targetOwnerUserId !== userId) throw forbidden('This request was not sent to you');
  const requesterUserId = await getRideOwnerUserId(requesterRideId);

  if (action === 'decline') {
    await pool.query(
      `UPDATE ride_matches SET status = 'DECLINED', responded_at = NOW() WHERE match_id = ? AND status = 'PENDING'`,
      [matchId]
    );
    await notificationService.createNotification(
      requesterUserId, 'MATCH_FOUND', 'Request declined',
      'The passenger declined to share. Pick another co-passenger from your match list.'
    );
    return { status: 'DECLINED' };
  }

  const connection = await pool.getConnection();
  let primaryRideId = requesterRideId;
  try {
    await connection.beginTransaction();
    const ids = [requesterRideId, targetRideId].sort((a, b) => a - b);
    const [locked] = await connection.query(
      'SELECT ride_id, passenger_id, status FROM rides WHERE ride_id IN (?, ?) ORDER BY ride_id FOR UPDATE', ids
    );
    const primary = locked.find((r) => r.ride_id === requesterRideId);
    const secondary = locked.find((r) => r.ride_id === targetRideId);
    if (!primary || !secondary || !OPEN_FOR_MATCH.includes(primary.status) || !OPEN_FOR_MATCH.includes(secondary.status)) {
      throw badRequest('One of the passengers is no longer available for this shared ride');
    }

    const [[fresh]] = await connection.query('SELECT status FROM ride_matches WHERE match_id = ? FOR UPDATE', [matchId]);
    if (fresh.status !== 'PENDING') throw badRequest('This request is no longer active');

    const [fares] = await connection.query(
      'SELECT ride_id, normal_estimated_fare, shared_estimated_fare FROM fare_calculations WHERE ride_id IN (?, ?)',
      [requesterRideId, targetRideId]
    );
    const fareOf = (id) => {
      const f = fares.find((x) => x.ride_id === id);
      return f ? Math.round(Number(f.shared_estimated_fare ?? f.normal_estimated_fare ?? 0)) : 0;
    };

    // Passenger A first, B second - the order drives the A/B labels everywhere.
    await connection.query(
      `INSERT INTO ride_passengers (ride_id, passenger_id, source_ride_id, fare_amount) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE source_ride_id = VALUES(source_ride_id), fare_amount = VALUES(fare_amount)`,
      [primaryRideId, primary.passenger_id, requesterRideId, fareOf(requesterRideId)]
    );
    await connection.query(
      `INSERT INTO ride_passengers (ride_id, passenger_id, source_ride_id, fare_amount) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE source_ride_id = VALUES(source_ride_id), fare_amount = VALUES(fare_amount)`,
      [primaryRideId, secondary.passenger_id, targetRideId, fareOf(targetRideId)]
    );

    await connection.query(`UPDATE rides SET status = 'MATCH_FOUND' WHERE ride_id = ?`, [primaryRideId]);
    await connection.query(
      `UPDATE rides SET status = 'CANCELLED', cancelled_at = NOW(), cancellation_reason = ? WHERE ride_id = ?`,
      [`Merged into shared ride #${primaryRideId}`, targetRideId]
    );
    await connection.query(
      `UPDATE ride_matches SET status = 'ACCEPTED', responded_at = NOW() WHERE match_id = ?`, [matchId]
    );
    // Every other suggestion that involved either passenger is now void.
    await connection.query(
      `UPDATE ride_matches SET status = 'CANCELLED'
       WHERE match_id <> ? AND status IN ('SUGGESTED', 'PENDING')
         AND (ride_id_a IN (?, ?) OR ride_id_b IN (?, ?))`,
      [matchId, requesterRideId, targetRideId, requesterRideId, targetRideId]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  const msg = 'Your shared ride is confirmed. Waiting for a driver to accept the trip.';
  await notificationService.createNotification(requesterUserId, 'MATCH_FOUND', 'Co-passenger accepted', msg);
  await notificationService.createNotification(targetOwnerUserId, 'MATCH_FOUND', 'Shared ride confirmed', msg);

  return { status: 'ACCEPTED', tripRideId: primaryRideId };
}

// ------------------------------------------------------------------
// Driver accepts an open ride request.
// ------------------------------------------------------------------
async function acceptRide(rideId, driverUserId) {
  const [[driverRow]] = await pool.query(
    'SELECT driver_id, verification_status FROM drivers WHERE user_id = ?', [driverUserId]
  );
  if (!driverRow) throw notFound('Driver profile not found');
  if (driverRow.verification_status !== 'VERIFIED') {
    throw forbidden('Your driver account is not yet verified by admin');
  }

  const [[vehicleRow]] = await pool.query(
    'SELECT vehicle_id FROM vehicles WHERE driver_id = ? LIMIT 1', [driverRow.driver_id]
  );
  if (!vehicleRow) throw badRequest('No vehicle registered for this driver');

  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');
  if (ride.driver_id) throw badRequest('This ride already has a driver assigned');
  if (!['REQUESTED', 'MATCHING', 'MATCH_FOUND'].includes(ride.status)) {
    throw badRequest(`Cannot accept a ride with status ${ride.status}`);
  }

  if (ride.ride_type === 'SHARED' && ride.status !== 'MATCH_FOUND') {
    throw badRequest('This shared ride is still waiting for a co-passenger to confirm');
  }

  // Conditional update: if two drivers tap Accept together, only one wins.
  const [assigned] = await pool.query(
    `UPDATE rides SET driver_id = ?, vehicle_id = ?, status = 'DRIVER_ASSIGNED'
     WHERE ride_id = ? AND driver_id IS NULL AND status IN ('REQUESTED', 'MATCHING', 'MATCH_FOUND')`,
    [driverRow.driver_id, vehicleRow.vehicle_id, rideId]
  );
  if (assigned.affectedRows === 0) throw conflict('Another driver has already accepted this ride');

  // Passengers get the driver's name, vehicle number and phone.
  const [[info]] = await pool.query(
    `SELECT u.full_name, u.phone, v.vehicle_model, v.vehicle_number
     FROM drivers d JOIN app_users u ON u.user_id = d.user_id
     JOIN vehicles v ON v.vehicle_id = ?
     WHERE d.driver_id = ?`,
    [vehicleRow.vehicle_id, driverRow.driver_id]
  );
  const driverText = info
    ? `${info.full_name} (${info.vehicle_model || 'vehicle'} ${info.vehicle_number}, phone ${info.phone})`
    : 'A driver';
  await notifyAllPassengersOnRide(rideId, 'DRIVER_ACCEPTED', 'Driver assigned', `${driverText} has accepted your ride.`);

  return { rideId: Number(rideId), status: 'DRIVER_ASSIGNED' };
}

// ------------------------------------------------------------------
// Driver advances the ride through its lifecycle.
// ------------------------------------------------------------------
async function updateRideStatus(rideId, newStatus, actingUserId, extra = {}) {
  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');

  const [[driverRow]] = await pool.query('SELECT user_id FROM drivers WHERE driver_id = ?', [ride.driver_id]);
  if (!driverRow || driverRow.user_id !== actingUserId) {
    throw forbidden('Only the assigned driver can update this ride status');
  }

  const allowed = ALLOWED_TRANSITIONS[ride.status] || [];
  if (!allowed.includes(newStatus)) {
    throw badRequest(`Cannot transition from ${ride.status} to ${newStatus}`);
  }

  let extraSet = '';
  if (newStatus === 'DRIVER_ARRIVED') extraSet = ', driver_arrived_at = NOW()';
  if (newStatus === 'RIDE_STARTED') extraSet = ', started_at = NOW()';
  if (newStatus === 'RIDE_COMPLETED') extraSet = ', completed_at = NOW()';

  await pool.query(`UPDATE rides SET status = ?${extraSet} WHERE ride_id = ?`, [newStatus, rideId]);

  // Waiting fee: computed the moment the ride actually starts, using
  // the real gap between when the driver marked "Arrived" and now -
  // not a guess, an actual elapsed-time calculation. Free for the
  // first FREE_WAIT_MINUTES, then charged per minute after that.
  if (newStatus === 'RIDE_STARTED' && ride.driver_arrived_at) {
    const [[freshRide]] = await pool.query('SELECT driver_arrived_at, started_at FROM rides WHERE ride_id = ?', [rideId]);
    const waitedMs = new Date(freshRide.started_at) - new Date(freshRide.driver_arrived_at);
    const waitedMinutes = Math.max(0, Math.floor(waitedMs / 60000));
    const billableMinutes = Math.max(0, waitedMinutes - FREE_WAIT_MINUTES);
    const waitingFee = +(billableMinutes * WAIT_FEE_PER_MINUTE).toFixed(2);
    if (waitingFee > 0) {
      await pool.query('UPDATE fare_calculations SET waiting_fee = ? WHERE ride_id = ?', [waitingFee, rideId]);
    }
  }

  // Toll/parking: driver-reported at ride completion (there's no live
  // toll-road detection integrated), added on top of the fare. Also
  // where final_fare actually gets locked in - normal/shared estimate
  // (whichever applied) plus any waiting fee plus any toll.
  if (newStatus === 'RIDE_COMPLETED') {
    const tollAmount = Number(extra.tollAmount) > 0 ? +Number(extra.tollAmount).toFixed(2) : 0;
    const [[fc]] = await pool.query(
      'SELECT normal_estimated_fare, shared_estimated_fare, waiting_fee FROM fare_calculations WHERE ride_id = ?',
      [rideId]
    );
    const [tripPassengers] = await pool.query(
      'SELECT ride_passenger_id, fare_amount FROM ride_passengers WHERE ride_id = ? ORDER BY ride_passenger_id', [rideId]
    );
    if (fc && ride.ride_type === 'SHARED' && tripPassengers.length > 1) {
      // Shared trip: each passenger keeps their own fare; toll + waiting fee are split equally.
      const extraShare = (Number(fc.waiting_fee || 0) + tollAmount) / tripPassengers.length;
      let total = 0;
      for (const tp of tripPassengers) {
        const own = tp.fare_amount != null ? Number(tp.fare_amount) : Number(fc.shared_estimated_fare || 0);
        const withExtras = Math.round(own + extraShare);
        total += withExtras;
        await pool.query('UPDATE ride_passengers SET fare_amount = ? WHERE ride_passenger_id = ?', [withExtras, tp.ride_passenger_id]);
      }
      await pool.query(
        'UPDATE fare_calculations SET toll_amount = ?, final_fare = ? WHERE ride_id = ?',
        [tollAmount, total, rideId]
      );
    } else if (fc) {
      const baseAmount = ride.ride_type === 'SHARED' ? fc.shared_estimated_fare : fc.normal_estimated_fare;
      const finalFare = +(Number(baseAmount) + Number(fc.waiting_fee || 0) + tollAmount).toFixed(2);
      await pool.query(
        'UPDATE fare_calculations SET toll_amount = ?, final_fare = ? WHERE ride_id = ?',
        [tollAmount, finalFare, rideId]
      );
    }
  }

  const notifTypeMap = { DRIVER_ARRIVING: 'DRIVER_ARRIVING', RIDE_STARTED: 'RIDE_STARTED', RIDE_COMPLETED: 'RIDE_COMPLETED' };
  if (notifTypeMap[newStatus]) {
    await notifyAllPassengersOnRide(rideId, notifTypeMap[newStatus], 'Ride update', `Your ride status is now ${newStatus.replace('_', ' ')}.`);
  }

  return { rideId: Number(rideId), status: newStatus };
}

// ------------------------------------------------------------------
async function cancelRide(rideId, actingUserId, reason) {
  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');

  const [[passengerOwner]] = await pool.query('SELECT user_id FROM passengers WHERE passenger_id = ?', [ride.passenger_id]);
  let driverOwnerId = null;
  if (ride.driver_id) {
    const [[d]] = await pool.query('SELECT user_id FROM drivers WHERE driver_id = ?', [ride.driver_id]);
    driverOwnerId = d ? d.user_id : null;
  }

  if (actingUserId !== passengerOwner.user_id && actingUserId !== driverOwnerId) {
    throw forbidden('You do not have permission to cancel this ride');
  }

  const allowed = ALLOWED_TRANSITIONS[ride.status] || [];
  if (!allowed.includes('CANCELLED')) {
    throw badRequest(`Cannot cancel a ride with status ${ride.status}`);
  }

  // Cancellation fee: only charged when the PASSENGER cancels AFTER a
  // driver has already committed to the ride (DRIVER_ASSIGNED or
  // later) - cancelling before a driver is assigned, or the driver
  // cancelling themselves, never costs the passenger anything.
  const DRIVER_COMMITTED_STATUSES = ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED'];
  if (actingUserId === passengerOwner.user_id && DRIVER_COMMITTED_STATUSES.includes(ride.status)) {
    await pool.query(
      'UPDATE fare_calculations SET cancellation_fee = ? WHERE ride_id = ?',
      [PASSENGER_CANCELLATION_FEE, rideId]
    );
  }

  await pool.query(
    `UPDATE rides SET status = 'CANCELLED', cancelled_at = NOW(), cancellation_reason = ?, cancelled_by_user_id = ? WHERE ride_id = ?`,
    [reason || 'No reason provided', actingUserId, rideId]
  );

  // Free any co-passenger who was locked by a pending request on this ride.
  await pool.query(
    `UPDATE ride_matches SET status = 'CANCELLED'
     WHERE status IN ('SUGGESTED', 'PENDING') AND (ride_id_a = ? OR ride_id_b = ?)`,
    [rideId, rideId]
  );

  await notifyAllPassengersOnRide(rideId, 'SYSTEM', 'Ride cancelled', `Your ride has been cancelled. Reason: ${reason || 'Not specified'}`);

  return { rideId: Number(rideId), status: 'CANCELLED' };
}

// ------------------------------------------------------------------
async function notifyAllPassengersOnRide(rideId, type, title, message) {
  const [passengerUsers] = await pool.query(
    `SELECT DISTINCT u.user_id FROM ride_passengers rp
       JOIN passengers p ON p.passenger_id = rp.passenger_id
       JOIN app_users u ON u.user_id = p.user_id WHERE rp.ride_id = ?
     UNION
     SELECT u.user_id FROM rides r
       JOIN passengers p ON p.passenger_id = r.passenger_id
       JOIN app_users u ON u.user_id = p.user_id WHERE r.ride_id = ?`,
    [rideId, rideId]
  );
  for (const pu of passengerUsers) {
    await notificationService.createNotification(pu.user_id, type, title, message);
  }
}

// ------------------------------------------------------------------
async function getMyRides(userId, role) {
  const isDriver = role === 'DRIVER';

  // Passengers also see the shared trip they JOINED (their own request was merged
  // into the trip owner's ride), and don't see their own merged-away request.
  const whereClause = isDriver
    ? 'WHERE t.user_id = ?'
    : `WHERE (t.user_id = ? OR EXISTS (
          SELECT 1 FROM ride_passengers rpx JOIN passengers ppx ON ppx.passenger_id = rpx.passenger_id
          WHERE rpx.ride_id = r.ride_id AND ppx.user_id = ?))
        AND NOT (r.status = 'CANCELLED' AND r.cancellation_reason LIKE 'Merged into shared ride%')`;
  const params = isDriver ? [userId] : [userId, userId];

  const [rows] = await pool.query(
    `SELECT r.*, pl.formatted_address AS pickupAddress, dl.formatted_address AS destAddress,
            du.user_id AS driverUserId, du.full_name AS driverName,
            du.phone AS driverPhone, du.preferred_language AS driverLanguage, du.avatar_path AS driverAvatarPath,
            v.vehicle_type AS vehicleType, v.vehicle_model AS vehicleModel,
            v.vehicle_number AS vehicleNumber, v.photo_path AS vehiclePhotoPath,
            pu.user_id AS passengerUserId, pu.full_name AS passengerName,
            fc.normal_estimated_fare AS normalEstimatedFare, fc.shared_estimated_fare AS sharedEstimatedFare,
            (SELECT rp2.fare_amount FROM ride_passengers rp2
               JOIN passengers pp2 ON pp2.passenger_id = rp2.passenger_id
              WHERE rp2.ride_id = r.ride_id AND pp2.user_id = ? LIMIT 1) AS myFare
     FROM rides r
     JOIN passengers t ON t.passenger_id = r.passenger_id
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     LEFT JOIN drivers d ON d.driver_id = r.driver_id
     LEFT JOIN app_users du ON du.user_id = d.user_id
     LEFT JOIN vehicles v ON v.driver_id = d.driver_id
     JOIN passengers p ON p.passenger_id = r.passenger_id
     JOIN app_users pu ON pu.user_id = p.user_id
     LEFT JOIN fare_calculations fc ON fc.ride_id = r.ride_id
     ${whereClause.replace('t.user_id', isDriver ? 'd.user_id' : 't.user_id')}
     ORDER BY r.requested_at DESC`,
    [userId, ...params]
  );

  let driverPos = null;
  if (isDriver) {
    const [[d]] = await pool.query('SELECT current_lat, current_lng FROM drivers WHERE user_id = ?', [userId]);
    if (d && d.current_lat != null) driverPos = { lat: d.current_lat, lng: d.current_lng };
  }
  // Only the rides that matter right now need the (extra) per-passenger lookups.
  const live = rows.filter((r) => !['CANCELLED'].includes(r.status));
  await attachTripInfo(live, { viewer: isDriver ? 'DRIVER' : 'PASSENGER', driverPos, viewerUserId: userId });
  rows.forEach((r) => { if (r.myFare != null) r.myFare = Number(r.myFare); });
  return rows;
}

async function getAvailableRidesForDriver(vehicleType, driverPos) {
  // Normal rides appear as soon as they are requested. A SHARED ride only
  // appears once passenger B has accepted (status MATCH_FOUND), so the driver
  // always sees one complete trip - never half a trip.
  const [rows] = await pool.query(
    `SELECT r.*, pl.formatted_address AS pickupAddress, dl.formatted_address AS destAddress,
            fc.normal_estimated_fare AS normalEstimatedFare, fc.shared_estimated_fare AS sharedEstimatedFare
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     LEFT JOIN fare_calculations fc ON fc.ride_id = r.ride_id
     WHERE r.driver_id IS NULL AND r.requested_vehicle_type = ?
       AND ( (r.ride_type = 'NORMAL' AND r.status IN ('REQUESTED', 'MATCHING', 'MATCH_FOUND'))
          OR (r.ride_type = 'SHARED' AND r.status = 'MATCH_FOUND') )
     ORDER BY r.requested_at ASC`,
    [vehicleType]
  );
  return attachTripInfo(rows, { viewer: 'DRIVER', driverPos });
}

async function getAvailableRidesForDriverUser(driverUserId) {
  const [[vehicleRow]] = await pool.query(
    `SELECT d.driver_id, d.current_lat, d.current_lng, v.vehicle_type FROM drivers d JOIN vehicles v ON v.driver_id = d.driver_id WHERE d.user_id = ? LIMIT 1`,
    [driverUserId]
  );
  if (!vehicleRow) throw badRequest('No vehicle registered for this driver account');
  const driverPos = vehicleRow.current_lat != null ? { lat: vehicleRow.current_lat, lng: vehicleRow.current_lng } : null;
  const rides = await getAvailableRidesForDriver(vehicleRow.vehicle_type, driverPos);

  // Log that these rides were shown to this driver, for real
  // acceptance-rate tracking (see getDriverPerformance below).
  // INSERT IGNORE + the unique(driver_id, ride_id) key means repeat
  // polling of the same list never creates duplicate offer rows.
  if (rides.length > 0) {
    const values = rides.map((r) => [vehicleRow.driver_id, r.ride_id]);
    pool.query(`INSERT IGNORE INTO ride_offers (driver_id, ride_id) VALUES ?`, [values])
      .catch(() => {}); // best-effort logging - never block the read path on this
  }

  return rides;
}

async function getRideDetails(rideId) {
  const [[ride]] = await pool.query(
    `SELECT r.*, pl.formatted_address AS pickupAddress, pl.latitude AS pickupLat, pl.longitude AS pickupLng,
            dl.formatted_address AS destAddress, dl.latitude AS destLat, dl.longitude AS destLng,
            du.full_name AS driverName, v.vehicle_model, v.vehicle_number
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     LEFT JOIN drivers d ON d.driver_id = r.driver_id
     LEFT JOIN app_users du ON du.user_id = d.user_id
     LEFT JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     WHERE r.ride_id = ?`,
    [rideId]
  );
  if (!ride) throw notFound('Ride not found');
  return ride;
}

async function getDriverPerformance(driverId, driverUserId) {
  const [[offerRow]] = await pool.query(
    `SELECT COUNT(DISTINCT ride_id) AS offeredCount FROM ride_offers WHERE driver_id = ?`,
    [driverId]
  );
  const [[acceptedRow]] = await pool.query(
    `SELECT COUNT(*) AS acceptedCount FROM rides r
     WHERE r.driver_id = ?
       AND EXISTS (SELECT 1 FROM ride_offers ro WHERE ro.ride_id = r.ride_id AND ro.driver_id = r.driver_id)`,
    [driverId]
  );
  const [[cancelledRow]] = await pool.query(
    `SELECT COUNT(*) AS cancelledByDriverCount FROM rides
     WHERE driver_id = ? AND status = 'CANCELLED' AND cancelled_by_user_id = ?`,
    [driverId, driverUserId]
  );

  const offeredCount = Number(offerRow.offeredCount) || 0;
  const acceptedCount = Number(acceptedRow.acceptedCount) || 0;
  const cancelledByDriverCount = Number(cancelledRow.cancelledByDriverCount) || 0;

  return {
    offeredCount,
    acceptedCount,
    acceptanceRate: offeredCount > 0 ? Math.min(100, Math.round((acceptedCount / offeredCount) * 100)) : null,
    cancelledByDriverCount,
    cancellationRate: acceptedCount > 0 ? Math.round((cancelledByDriverCount / acceptedCount) * 100) : null,
  };
}

// ------------------------------------------------------------------
// One trip, all passengers, each with their own fare and paid status.
// Drivers get full details (phone, pickup, drop). Passengers get a
// privacy-safe version.
// ------------------------------------------------------------------
async function getRideTrip(rideId, userId, role) {
  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');

  let driverPos = null;
  if (role === 'DRIVER') {
    const [[d]] = await pool.query('SELECT user_id, current_lat, current_lng FROM drivers WHERE driver_id = ?', [ride.driver_id]);
    if (!d || d.user_id !== userId) throw forbidden('You are not the driver of this ride');
    if (d.current_lat != null) driverPos = { lat: d.current_lat, lng: d.current_lng };
  } else {
    const [[member]] = await pool.query(
      `SELECT 1 AS ok FROM passengers p WHERE p.user_id = ? AND (
         p.passenger_id = ? OR EXISTS (SELECT 1 FROM ride_passengers rp WHERE rp.ride_id = ? AND rp.passenger_id = p.passenger_id))`,
      [userId, ride.passenger_id, rideId]
    );
    if (!member) throw forbidden('You are not a passenger on this ride');
  }

  const passengers = await getTripPassengers(rideId);
  const totalFare = +passengers.reduce((s, p) => s + p.fare, 0).toFixed(2);
  if (role === 'DRIVER') {
    return { rideId: Number(rideId), status: ride.status, rideType: ride.ride_type, passengers, totalFare, stopOrder: buildStopOrder(passengers, driverPos) };
  }
  return {
    rideId: Number(rideId), status: ride.status, rideType: ride.ride_type, totalFare,
    passengers: passengers.map((p) => ({
      label: p.label, name: p.userId === userId ? p.name : String(p.name).split(' ')[0],
      isMe: p.userId === userId, fare: p.fare, paymentStatus: p.paymentStatus,
    })),
  };
}

// Driver marks ONE passenger as paid (the trip is fully paid when everyone is).
async function markPassengerPaid(rideId, passengerId, driverUserId, method = 'UPI_SIMULATED') {
  if (!['CASH', 'UPI_SIMULATED'].includes(method)) throw badRequest('Invalid payment method');

  const [[ride]] = await pool.query('SELECT * FROM rides WHERE ride_id = ?', [rideId]);
  if (!ride) throw notFound('Ride not found');
  const [[drv]] = await pool.query('SELECT user_id FROM drivers WHERE driver_id = ?', [ride.driver_id]);
  if (!drv || drv.user_id !== driverUserId) throw forbidden('Only the assigned driver can record payments');
  if (ride.status !== 'RIDE_COMPLETED') throw badRequest('The ride must be completed before collecting payment');

  const [[rp]] = await pool.query(
    'SELECT ride_passenger_id, fare_amount, payment_status FROM ride_passengers WHERE ride_id = ? AND passenger_id = ?',
    [rideId, passengerId]
  );
  if (!rp) throw notFound('That passenger is not on this trip');

  if (rp.payment_status !== 'PAID') {
    await pool.query(
      `UPDATE ride_passengers SET payment_status = 'PAID', paid_at = NOW() WHERE ride_passenger_id = ?`,
      [rp.ride_passenger_id]
    );
    const [[already]] = await pool.query(
      `SELECT payment_id FROM payments WHERE ride_id = ? AND passenger_id = ? AND status = 'SUCCESS' LIMIT 1`,
      [rideId, passengerId]
    );
    if (!already) {
      await pool.query(
        `INSERT INTO payments (ride_id, passenger_id, amount, payment_method, status) VALUES (?, ?, ?, ?, 'SUCCESS')`,
        [rideId, passengerId, Number(rp.fare_amount || 0), method]
      );
    }
  }

  const [[left]] = await pool.query(
    `SELECT COUNT(*) AS unpaid FROM ride_passengers WHERE ride_id = ? AND payment_status <> 'PAID'`, [rideId]
  );
  return { rideId: Number(rideId), passengerId: Number(passengerId), allPaid: Number(left.unpaid) === 0 };
}

module.exports = {
  createRide, findAndSaveMatches, getRideMatches,
  requestMatch, cancelMatchRequest, getIncomingMatchRequests, respondToMatchRequest,
  getRideTrip, markPassengerPaid,
  acceptRide, updateRideStatus, cancelRide,
  getMyRides, getAvailableRidesForDriverUser, getRideDetails,
  getDriverPerformance,
  ALLOWED_TRANSITIONS,
};