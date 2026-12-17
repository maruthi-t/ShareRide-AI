// backend/services/fareService.js
//
// Calculates fare estimates using REAL distance/duration pulled from
// mapService (OSRM routing) - never a fixed/hardcoded number.
//
// IMPORTANT (also enforced in the API response): these are estimates
// based on the pricing config below, not officially filed/regulated
// commercial pricing. That's stated explicitly in every response so
// the app never implies it's a government-approved fare meter.

const mapService = require('./mapService');
const demandService = require('./demandService');

// Per-vehicle-type pricing config. In a real company this would come
// from a pricing team / database table - here it's a clearly documented
// constant so it's easy to justify and tune during your demo.
const VEHICLE_FARE_CONFIG = {
  BIKE: { baseFare: 20, perKm: 6, perMinute: 1.0, minimumFare: 35 },
  AUTO: { baseFare: 30, perKm: 11, perMinute: 1.5, minimumFare: 50 },
  CAR: { baseFare: 50, perKm: 14, perMinute: 2.0, minimumFare: 80 },
  SUV: { baseFare: 70, perKm: 18, perMinute: 2.5, minimumFare: 110 },
};

// Shared rides are estimated to cost ~35% less than a solo ride -
// this reflects splitting overlapping route cost between passengers.
const SHARED_RIDE_DISCOUNT = 0.35;

// Surge multiplier by predicted demand level in the pickup's nearest
// zone - ties into the SAME real ml-service demand model used for the
// driver's "recommended zones" map, not a separate/fake number.
const SURGE_MULTIPLIERS = { LOW: 1.0, MEDIUM: 1.15, HIGH: 1.35 };

function toModelDayOfWeek(jsDay) {
  return jsDay === 0 ? 6 : jsDay - 1;
}

// Great-circle distance in km - used only to find which of the fixed
// demand zones is nearest the pickup point (surge is zone-based, not
// computed from exact GPS coordinates).
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Surge is a best-effort add-on, never a reason to fail a fare
// estimate - if the ML service is unreachable, this quietly returns
// no surge (1.0x) instead of blocking the whole request, same
// resilience pattern used everywhere else in this app (notifications,
// map service, etc).
async function getSurgeMultiplier(pickupLat, pickupLng) {
  try {
    const now = new Date();
    const zones = await demandService.predictAllZones(now.getHours(), toModelDayOfWeek(now.getDay()));
    if (!zones || zones.length === 0) return { multiplier: 1.0, zoneName: null, demandLevel: null };

    let nearest = zones[0];
    let nearestDist = haversineKm(pickupLat, pickupLng, nearest.latitude, nearest.longitude);
    for (const z of zones.slice(1)) {
      const d = haversineKm(pickupLat, pickupLng, z.latitude, z.longitude);
      if (d < nearestDist) { nearest = z; nearestDist = d; }
    }
    return {
      multiplier: SURGE_MULTIPLIERS[nearest.demandLevel] || 1.0,
      zoneName: nearest.zoneName,
      demandLevel: nearest.demandLevel,
    };
  } catch {
    return { multiplier: 1.0, zoneName: null, demandLevel: null };
  }
}

// ------------------------------------------------------------------
// Main entry point. Computes a fare estimate for a single trip.
// Does NOT persist anything - this is a pre-booking "how much will
// this cost" calculator. The Ride Booking module (later step) will
// call this again and persist the result into fare_calculations
// once a ride is actually confirmed.
// ------------------------------------------------------------------
async function estimateFare({ pickupLat, pickupLng, destLat, destLng, vehicleType }) {
  if (!VEHICLE_FARE_CONFIG[vehicleType]) {
    const err = new Error(`Invalid vehicle type: ${vehicleType}`);
    err.status = 400;
    throw err;
  }

  // Real distance/time from OSRM (Step 7), not an assumption -
  // unless OSRM itself was unreachable, in which case mapService
  // falls back to a straight-line-based estimate (isEstimateFallback).
  const { distanceKm, durationMinutes, isEstimateFallback } = await mapService.getRoute(
    pickupLat, pickupLng, destLat, destLng
  );

  const config = VEHICLE_FARE_CONFIG[vehicleType];

  const baseFare = config.baseFare;
  const distanceFare = +(distanceKm * config.perKm).toFixed(2);
  const timeFare = +(durationMinutes * config.perMinute).toFixed(2);

  const surge = await getSurgeMultiplier(pickupLat, pickupLng);
  const preSurgeFare = baseFare + distanceFare + timeFare;
  const surgeAmount = +((preSurgeFare * surge.multiplier) - preSurgeFare).toFixed(2);

  // Minimum fare floor applies AFTER surge, same as real apps - surge
  // can only push the price up from whatever the floor already is.
  const normalEstimatedFare = Math.max(
    +(preSurgeFare + surgeAmount).toFixed(2),
    config.minimumFare
  );
  const sharedEstimatedFare = +(normalEstimatedFare * (1 - SHARED_RIDE_DISCOUNT)).toFixed(2);
  const estimatedSaving = +(normalEstimatedFare - sharedEstimatedFare).toFixed(2);

  return {
    vehicleType,
    distanceKm,
    durationMinutes,
    breakdown: { baseFare, distanceFare, timeFare, surgeAmount, minimumFareApplied: config.minimumFare },
    surge: { multiplier: surge.multiplier, zoneName: surge.zoneName, demandLevel: surge.demandLevel },
    normalEstimatedFare,
    sharedEstimatedFare,
    estimatedSaving,
    isEstimate: true,
    isRouteEstimateFallback: !!isEstimateFallback,
    disclaimer: isEstimateFallback
      ? 'The routing service was temporarily unavailable, so distance/time here is a rough straight-line estimate - the final fare may differ.'
      : 'This is an estimated fare, not an officially regulated pricing system.',
  };
}

module.exports = { estimateFare, VEHICLE_FARE_CONFIG };