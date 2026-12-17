// backend/services/mapService.js
//
// Map/location abstraction layer:
//   - MapTiler -> geocoding (address text -> lat/lng) and reverse geocoding
//   - OSRM     -> routing (distance, duration, route path) - MapTiler
//                 does not offer a routing/directions API on any plan,
//                 so OSRM's free public router is kept for this part.
//
// Every other module (ride booking, fare calculation, matching) should
// call THIS file, never MapTiler/OSRM directly - if you ever switch
// providers later, this is the only file that needs to change.
//
// MapTiler requires a free API key (100,000 requests/month, no card
// needed): sign up at https://www.maptiler.com/, then set
// MAPTILER_API_KEY in backend/.env.

const axios = require('axios');
require('dotenv').config();

const MAPTILER_API_KEY = process.env.MAPTILER_API_KEY;
const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';

// Karnataka's real geographic bounding box (minLon, minLat, maxLon, maxLat).
// Covers the whole state end-to-end - from Bidar in the north to Chamarajanagar
// in the south, Belagavi in the west to Kolar in the east - with a small
// margin so border villages aren't accidentally excluded.
const KARNATAKA_BBOX = [74.0, 11.5, 78.6, 18.5];

function isWithinKarnataka(lat, lng) {
  const [minLon, minLat, maxLon, maxLat] = KARNATAKA_BBOX;
  return lat >= minLat && lat <= maxLat && lng >= minLon && lng <= maxLon;
}

const maptilerClient = axios.create({
  baseURL: 'https://api.maptiler.com',
  timeout: 10000,
});

const osrmClient = axios.create({
  baseURL: OSRM_BASE_URL,
  timeout: 15000, // bumped from 8000 - public OSRM demo server can be slow under load
});

function requireMapTilerKey() {
  if (!MAPTILER_API_KEY) {
    const err = new Error(
      'Map search is not configured yet: MAPTILER_API_KEY is missing from backend/.env. Get a free key at https://www.maptiler.com/ and add it.'
    );
    err.status = 503;
    throw err;
  }
}

// Wraps a MapTiler axios call so failures come back as a clear,
// actionable message instead of a raw axios error.
async function callMapTiler(requestFn) {
  try {
    return await requestFn();
  } catch (err) {
    // A missing err.response means the request never got a reply at
    // all (timeout, DNS blip, momentary Wi-Fi drop) - these are often
    // transient, especially on a laptop moving between networks, so
    // retry once before giving up rather than failing the whole
    // request on a single brief hiccup.
    if (!err.response) {
      try {
        return await requestFn();
      } catch (retryErr) {
        if (!retryErr.response) {
          const connErr = new Error('Could not reach the map service. Check your internet connection and try again.');
          connErr.status = 503;
          throw connErr;
        }
        err = retryErr; // fall through to normal status-code handling below
      }
    }

    if (err.response.status === 401 || err.response.status === 403) {
      const authErr = new Error('The map service rejected this request - check that MAPTILER_API_KEY in backend/.env is correct and active.');
      authErr.status = 503;
      throw authErr;
    }
    if (err.response.status === 429) {
      const quotaErr = new Error('The map service\'s free monthly quota has been used up. Please try again next month or upgrade the MapTiler plan.');
      quotaErr.status = 503;
      throw quotaErr;
    }
    const upstreamErr = new Error(`Map service error (${err.response.status}). Please try again shortly.`);
    upstreamErr.status = 502;
    throw upstreamErr;
  }
}

// ------------------------------------------------------------------
// Forward geocoding: turn a search string ("MG Road, Bengaluru")
// into a list of candidate real-world locations.
// Used for: pickup/destination search boxes with autocomplete.
// ------------------------------------------------------------------
async function geocodeAddress(query) {
  requireMapTilerKey();

  async function runSearch(q) {
    const { data } = await callMapTiler(() =>
      maptilerClient.get(`/geocoding/${encodeURIComponent(q)}.json`, {
        params: {
          key: MAPTILER_API_KEY,
          limit: 8, // fetch a few extra since some will get filtered out below
          country: 'in',
          bbox: KARNATAKA_BBOX.join(','),
        },
      })
    );
    const results = (data.features || []).map((feature) => ({
      formattedAddress: feature.place_name,
      latitude: feature.center[1],
      longitude: feature.center[0],
      placeId: feature.id || null,
      type: feature.place_type ? feature.place_type[0] : null,
    }));
    // MapTiler's bbox is a hint, not a guaranteed hard filter - so we
    // enforce it strictly ourselves rather than trusting the upstream API.
    return results.filter((r) => isWithinKarnataka(r.latitude, r.longitude)).slice(0, 5);
  }

  // Always search the EXACT text the user typed first - the
  // country+bbox params above already scope results to
  // Karnataka/India, so appending ", Karnataka" isn't usually needed
  // and can actively hurt short/partial queries (e.g. mid-typing
  // "day" for "Sanjaynagar") by making the geocoder match on
  // "Karnataka" as the dominant token instead of what was actually
  // typed, returning irrelevant "Karnataka State Highway..."-style
  // results instead.
  let filtered = await runSearch(query);

  // Only if the exact query finds NOTHING do we retry once with
  // region context appended - this helps genuinely under-indexed,
  // very short village/landmark names that need disambiguation,
  // without corrupting normal searches.
  const lowerQuery = query.toLowerCase();
  const alreadyHasContext = lowerQuery.includes('karnataka') || lowerQuery.includes('india');
  if (filtered.length === 0 && !alreadyHasContext && query.trim().length >= 4) {
    filtered = await runSearch(`${query}, Karnataka`);
  }

  return filtered;
}

// ------------------------------------------------------------------
// Reverse geocoding: turn coordinates into a readable address.
// Used for: "Use my current location" (browser GPS gives lat/lng,
// we convert it to something readable to show the passenger).
// ------------------------------------------------------------------
async function reverseGeocode(latitude, longitude) {
  requireMapTilerKey();

  const { data } = await callMapTiler(() =>
    maptilerClient.get(`/geocoding/${longitude},${latitude}.json`, {
      params: { key: MAPTILER_API_KEY },
    })
  );

  const feature = (data.features || [])[0];
  if (!feature) {
    const err = new Error('Could not resolve an address for this location');
    err.status = 404;
    throw err;
  }

  return {
    formattedAddress: feature.place_name,
    latitude,
    longitude,
  };
}

// ------------------------------------------------------------------
// Routing: real driving distance, duration, and path between two points.
// Used for: fare calculation, ETA display, drawing the route on the map,
// and route-overlap calculation for the AI matching model.
//
// IMPORTANT: OSRM expects coordinates as "longitude,latitude" - the
// OPPOSITE order from how we normally write lat/lng. This is the #1
// source of "route not found" bugs with OSRM.
// ------------------------------------------------------------------
// Great-circle (straight-line) distance between two points, in km.
// Used only as an emergency fallback when OSRM itself is unreachable -
// real road distance is always somewhat longer than straight-line, so
// this is adjusted with a fixed multiplier below, not used raw.
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Straight-line distance underestimates real roads (which curve,
// detour around blocks, etc) - 1.3x is a commonly-used rule-of-thumb
// correction factor for urban road networks.
const ROAD_DISTANCE_FACTOR = 1.3;
// Assumed average city driving speed, for estimating duration when we
// only have a fallback distance and no real route timing from OSRM.
const ASSUMED_AVG_SPEED_KMH = 25;

async function getRoute(originLat, originLng, destLat, destLng) {
  const coordString = `${originLng},${originLat};${destLng},${destLat}`;

  let data;
  try {
    ({ data } = await osrmClient.get(`/route/v1/driving/${coordString}`, {
      params: { overview: 'full', geometries: 'geojson' },
    }));
  } catch (err) {
    // Log the REAL underlying reason so it shows up in the terminal -
    // without this, every failure just looks like a generic message
    // with no way to tell timeout vs rate-limit vs network issue apart.
    console.error('OSRM routing failed, falling back to straight-line estimate:', {
      message: err.message,
      code: err.code,
      status: err.response?.status,
      data: err.response?.data,
      coordString,
    });

    // The free public OSRM demo server has no uptime guarantee and
    // times out under load - rather than hard-failing every ride
    // booking / fare estimate when that happens, fall back to a
    // straight-line-based estimate so the app stays usable. This is
    // clearly a rougher number than a real routed distance, so it's
    // flagged via isEstimateFallback for anything that wants to show
    // that to the user.
    const straightLineKm = haversineKm(originLat, originLng, destLat, destLng);
    const estimatedKm = +(straightLineKm * ROAD_DISTANCE_FACTOR).toFixed(2);
    const estimatedMinutes = Math.ceil((estimatedKm / ASSUMED_AVG_SPEED_KMH) * 60);

    return {
      distanceKm: estimatedKm,
      durationMinutes: estimatedMinutes,
      routeGeometry: null, // no real path to draw on the map for this fallback
      isEstimateFallback: true,
    };
  }

  if (!data.routes || data.routes.length === 0) {
    const err = new Error('No route could be found between these locations');
    err.status = 404;
    throw err;
  }

  const route = data.routes[0];

  return {
    distanceKm: +(route.distance / 1000).toFixed(2),
    durationMinutes: Math.ceil(route.duration / 60),
    // GeoJSON LineString: { type: 'LineString', coordinates: [[lng,lat], ...] }
    // Pass this straight into the frontend map as a GeoJSON source.
    routeGeometry: route.geometry,
    isEstimateFallback: false,
  };
}

module.exports = { geocodeAddress, reverseGeocode, getRoute };