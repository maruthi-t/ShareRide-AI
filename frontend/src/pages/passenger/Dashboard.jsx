// frontend/src/pages/passenger/Dashboard.jsx
//
// The real booking screen. Wired end-to-end to backend Steps 7 (maps),
// 8 (AI matching), 9 (fare), and 13 (ride booking) - every number shown
// here is a live value from those services. Redesigned onto the shared
// SidebarLayout; stat cards are computed from the passenger's real ride
// history (no wallet/savings table exists in the schema, so those
// numbers aren't shown here - only what's genuinely in the database).

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import SidebarLayout from '../../components/SidebarLayout.jsx';
import LocationSearchInput from '../../components/LocationSearchInput.jsx';
import SavedPlacesChips from '../../components/SavedPlacesChips.jsx';
import MapView from '../../components/MapView.jsx';
import RideStatusStepper from '../../components/RideStatusStepper.jsx';
import { reverseGeocode, getRoute } from '../../services/mapService.js';
import { estimateFare } from '../../services/fareService.js';
import { createRide, getRideMatches, requestMatch, cancelMatchRequest, getMyRides } from '../../services/rideService.js';
import CoPassengerRequests from '../../components/CoPassengerRequests.jsx';
import { validateCoupon, listOffers } from '../../services/couponService.js';
import CounterpartRating from '../../components/CounterpartRating.jsx';
import ShareRideButton from '../../components/ShareRideButton.jsx';
import FavoriteDriverButton from '../../components/FavoriteDriverButton.jsx';
import RazorpayPaymentButton from '../../components/RazorpayPaymentButton.jsx';

const VEHICLE_TYPES = ['BIKE', 'AUTO', 'CAR', 'SUV'];
const FILE_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace('/api', '');

function StatCard({ icon, value, label }) {
  return (
    <div className="dash-stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

// A compact, custom hero illustration for the booking card - a car
// following a dashed route between two pins, on a soft gradient
// backdrop. This is the one deliberately bold moment on the page (see
// design principle: spend boldness in one place) - everything else
// around it stays quiet. Built as inline SVG, not a stock/photo asset,
// so it inherits the app's own visual language instead of looking
// bolted-on.
function BookingHeroIllustration() {
  return (
    <svg viewBox="0 0 400 120" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <defs>
        <linearGradient id="heroBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5B4FE8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#16A38A" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect width="400" height="120" rx="20" fill="url(#heroBg)" />
      {/* dashed route */}
      <path d="M 50 85 Q 140 30 200 60 T 350 40" fill="none" stroke="#FFC93C" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" opacity="0.85" />
      {/* pickup pin */}
      <circle cx="50" cy="85" r="7" fill="#16A38A" stroke="#0B0F1A" strokeWidth="2" />
      {/* destination pin */}
      <path d="M350 40 c0 -11 -9 -20 -20 -20 s-20 9 -20 20 c0 15 20 30 20 30 s20 -15 20 -30 z" fill="#FFC93C" transform="translate(0,-5)" />
      {/* car */}
      <g transform="translate(175, 45)">
        <rect x="-22" y="-6" width="44" height="18" rx="6" fill="#F7F8FA" />
        <rect x="-14" y="-14" width="28" height="12" rx="5" fill="#F7F8FA" />
        <circle cx="-12" cy="14" r="5" fill="#0B0F1A" />
        <circle cx="12" cy="14" r="5" fill="#0B0F1A" />
      </g>
    </svg>
  );
}

export default function PassengerDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { SUPPORTED_LANGUAGES } = useLanguage();

  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [vehicleType, setVehicleType] = useState('CAR');
  const [rideType, setRideType] = useState('SHARED');

  const [routeInfo, setRouteInfo] = useState(null);
  const [fareInfo, setFareInfo] = useState(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [estimateError, setEstimateError] = useState('');
  const [locatingGPS, setLocatingGPS] = useState(false);

  // Per-vehicle-type fare preview shown inline in the vehicle picker
  // (e.g. "Car ~₹185"), so the passenger can compare before choosing -
  // fetched for all 4 types in parallel once pickup+destination are set.
  const [vehicleFares, setVehicleFares] = useState({}); // { CAR: number, BIKE: number, ... }
  const [vehicleFaresLoading, setVehicleFaresLoading] = useState(false);

  const [offers, setOffers] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const [bookingResult, setBookingResult] = useState(null);
  const [matches, setMatches] = useState([]);
  // Shared ride: A can pick exactly ONE co-passenger (radio-style) and send a request.
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [requestSending, setRequestSending] = useState(false);
  const [matchNotice, setMatchNotice] = useState('');
  // A request A already sent, still waiting for the co-passenger's answer.
  const pendingMatch = matches.find((m) => m.status === 'PENDING');
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const [myRides, setMyRides] = useState([]);
  const [ridesLoading, setRidesLoading] = useState(true);

  useEffect(() => {
    listOffers().then(setOffers).catch(() => {});
  }, []);

  useEffect(() => {
    getMyRides()
      .then(setMyRides)
      .catch(() => {})
      .finally(() => setRidesLoading(false));
  }, [bookingResult]); // eslint-disable-line react-hooks/exhaustive-deps

  // While A's request is waiting for B, check every few seconds whether B accepted,
  // declined, or the request expired.
  useEffect(() => {
    if (!bookingResult?.rideId || !pendingMatch) return undefined;
    const rideId = bookingResult.rideId;
    const timer = setInterval(async () => {
      try {
        const [m, rides] = await Promise.all([getRideMatches(rideId), getMyRides()]);
        setMyRides(rides);
        const mine = rides.find((r) => r.ride_id === rideId);
        if (mine && mine.status === 'MATCH_FOUND') {
          setMatches([]);
          setSelectedMatchId(null);
          setMatchNotice('Your co-passenger accepted! Waiting for a driver to accept the trip.');
          return;
        }
        setMatches(m);
        if (!m.some((x) => x.status === 'PENDING')) {
          setSelectedMatchId(null);
          setMatchNotice('That request was declined or timed out. Please choose another co-passenger.');
        }
      } catch {
        // ignore a failed poll tick
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [bookingResult?.rideId, pendingMatch?.match_id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function refreshEstimate(newPickup, newDestination, newVehicleType) {
    const p = newPickup || pickup;
    const d = newDestination || destination;
    const v = newVehicleType || vehicleType;
    if (!p || !d) return;

    setLoadingEstimate(true);
    setEstimateError('');
    try {
      const [route, fare] = await Promise.all([
        getRoute(p.latitude, p.longitude, d.latitude, d.longitude),
        estimateFare({
          pickupLat: p.latitude, pickupLng: p.longitude,
          destLat: d.latitude, destLng: d.longitude, vehicleType: v,
        }),
      ]);
      setRouteInfo(route);
      setFareInfo(fare);
    } catch (err) {
      setEstimateError(err.response?.data?.error || t('common.error'));
      setRouteInfo(null);
      setFareInfo(null);
    } finally {
      setLoadingEstimate(false);
    }
  }

  // Fetches a fare estimate for EVERY vehicle type in parallel, so the
  // picker can show "Bike ~₹60 / Auto ~₹95 / Car ~₹185 / SUV ~₹260"
  // before the passenger commits to one - same real /api/fare/estimate
  // endpoint as the main estimate, just called 4x at once.
  // rideTypeOverride is accepted explicitly (not read from state)
  // because this is sometimes called in the same click handler that
  // just called setRideType() - React state updates are async, so
  // reading the `rideType` state variable here could still see the
  // OLD value for one render.
  async function refreshVehicleFares(newPickup, newDestination, rideTypeOverride) {
    const p = newPickup || pickup;
    const d = newDestination || destination;
    const rt = rideTypeOverride || rideType;
    if (!p || !d) return;

    setVehicleFaresLoading(true);
    try {
      const results = await Promise.all(
        VEHICLE_TYPES.map((v) =>
          estimateFare({
            pickupLat: p.latitude, pickupLng: p.longitude,
            destLat: d.latitude, destLng: d.longitude, vehicleType: v,
          }).catch(() => null)
        )
      );
      const fares = {};
      VEHICLE_TYPES.forEach((v, i) => {
        const f = results[i];
        if (f) fares[v] = rt === 'SHARED' ? (f.sharedEstimatedFare ?? f.normalEstimatedFare) : f.normalEstimatedFare;
      });
      setVehicleFares(fares);
    } finally {
      setVehicleFaresLoading(false);
    }
  }

  function handlePickupSelect(place) {
    setPickup(place);
    setBookingResult(null);
    setAppliedCoupon(null);
    refreshEstimate(place, destination, vehicleType);
    refreshVehicleFares(place, destination);
  }

  function handleDestinationSelect(place) {
    setDestination(place);
    setBookingResult(null);
    setAppliedCoupon(null);
    refreshEstimate(pickup, place, vehicleType);
    refreshVehicleFares(pickup, place);
  }

  function handleVehicleTypeChange(v) {
    setVehicleType(v);
    setBookingResult(null);
    setMatches([]);
    setSelectedMatchId(null);
    setMatchNotice('');
    setAppliedCoupon(null);
    // Bike carries one passenger: a bike can only be booked as a normal ride.
    if (v === 'BIKE' && rideType === 'SHARED') {
      setRideType('NORMAL');
      refreshVehicleFares(pickup, destination, 'NORMAL');
    }
    refreshEstimate(pickup, destination, v);
  }

  async function handleApplyCoupon(codeOverride) {
    const code = (codeOverride || couponInput).trim();
    if (!code || !fareInfo) return;
    setCouponLoading(true);
    setCouponError('');
    try {
      const fareBeingCharged = rideType === 'SHARED' ? fareInfo.sharedEstimatedFare : fareInfo.normalEstimatedFare;
      const result = await validateCoupon(code, fareBeingCharged);
      setAppliedCoupon(result);
      setCouponInput('');
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.error || t('common.error'));
    } finally {
      setCouponLoading(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponError('');
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setEstimateError('Geolocation is not supported by your browser');
      return;
    }
    setLocatingGPS(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const result = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          handlePickupSelect({
            formattedAddress: result.formattedAddress,
            latitude: result.latitude,
            longitude: result.longitude,
          });
        } catch (err) {
          // Surface the real backend/network reason instead of a fixed
          // generic string, so this is actually diagnosable if it fails.
          const reason = err.response?.data?.error
            || (err.request ? 'Location service unreachable — check your connection or that the backend is running.' : err.message);
          setEstimateError(`Could not resolve your current location: ${reason}`);
        } finally {
          setLocatingGPS(false);
        }
      },
      () => {
        setEstimateError('Location permission denied');
        setLocatingGPS(false);
      }
    );
  }

  async function handleBook() {
    if (!pickup || !destination) return;
    const effectiveRideType = vehicleType === 'BIKE' ? 'NORMAL' : rideType; // never send bike + shared
    setBooking(true);
    setBookingError('');
    setBookingResult(null);
    setMatches([]);
    setSelectedMatchId(null);
    setMatchNotice('');
    try {
      const result = await createRide({
        pickup: { lat: pickup.latitude, lng: pickup.longitude, address: pickup.formattedAddress },
        destination: { lat: destination.latitude, lng: destination.longitude, address: destination.formattedAddress },
        vehicleType,
        rideType: effectiveRideType,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
      });
      setBookingResult(result);
      setAppliedCoupon(null);
      setCouponInput('');
      if (result.matchesFound > 0) {
        const m = await getRideMatches(result.rideId);
        setMatches(m);
      }
    } catch (err) {
      setBookingError(err.response?.data?.error || t('common.error'));
    } finally {
      setBooking(false);
    }
  }

  // Step 1 of a shared ride: send a request to the ONE selected co-passenger.
  // Nothing is merged until that passenger accepts.
  async function handleSendRequest() {
    if (!selectedMatchId || !bookingResult) return;
    setRequestSending(true);
    setMatchNotice('');
    try {
      await requestMatch(bookingResult.rideId, selectedMatchId);
      setMatches(await getRideMatches(bookingResult.rideId));
    } catch (err) {
      setMatchNotice(err.response?.data?.error || t('common.error'));
      try { setMatches(await getRideMatches(bookingResult.rideId)); } catch { /* ignore */ }
    } finally {
      setRequestSending(false);
    }
  }

  async function handleCancelRequest() {
    try {
      await cancelMatchRequest(bookingResult.rideId);
      setMatches(await getRideMatches(bookingResult.rideId));
      setSelectedMatchId(null);
      setMatchNotice('Request cancelled. You can choose another co-passenger.');
    } catch (err) {
      setMatchNotice(err.response?.data?.error || t('common.error'));
    }
  }

  const completedCount = myRides.filter((r) => r.status === 'RIDE_COMPLETED').length;
  const sharedCount = myRides.filter((r) => r.ride_type === 'SHARED').length;
  const activeRide = myRides.find((r) =>
    ['REQUESTED', 'MATCHING', 'MATCH_FOUND', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'RIDE_STARTED'].includes(r.status)
  );
  const recentRide = myRides.find((r) => r.status === 'RIDE_COMPLETED');

  return (
    <SidebarLayout title={`Good day, ${user?.fullName?.split(' ')[0] || ''} 👋`} subtitle="Where are you going today?" showBack>
      <div className="dash-stats">
        <StatCard icon="🚗" value={myRides.length} label="Total rides" />
        <StatCard icon="✅" value={completedCount} label="Completed" />
        <StatCard icon="🤝" value={sharedCount} label="Shared rides" />
        <StatCard icon={activeRide ? '🟢' : '⚪'} value={activeRide ? 'Active' : 'None'} label="Ride in progress" />
      </div>

      <CoPassengerRequests onChanged={() => getMyRides().then(setMyRides).catch(() => {})} />

      <div className="dash-grid">
        <div>
          <div className="panel" style={{ borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 28px rgba(0,0,0,0.28)' }}>
            <div style={{ margin: '-22px -22px 16px' }}>
              <BookingHeroIllustration />
            </div>
            <div className="panel-title">Book a ride</div>

            <LocationSearchInput
              label={t('booking.pickup')}
              value={pickup}
              onSelect={handlePickupSelect}
              placeholder={t('booking.search_destination')}
            />
            <SavedPlacesChips onSelect={handlePickupSelect} currentPlace={pickup} />
            <button
              type="button"
              className="btn-secondary"
              style={{ marginBottom: 16, fontSize: 12 }}
              onClick={useCurrentLocation}
              disabled={locatingGPS}
            >
              {locatingGPS ? t('common.loading') : `📍 ${t('booking.current_location')}`}
            </button>

            <LocationSearchInput
              label={t('booking.destination')}
              value={destination}
              onSelect={handleDestinationSelect}
              placeholder={t('booking.search_destination')}
            />
            <SavedPlacesChips onSelect={handleDestinationSelect} currentPlace={destination} />

            <div className="field-group">
              <label className="label">{t('booking.vehicle_type')}</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {VEHICLE_TYPES.map((v) => {
                  const meta = {
                    BIKE: { icon: '🏍️', seats: 1 },
                    AUTO: { icon: '🛺', seats: 3 },
                    CAR: { icon: '🚗', seats: 4 },
                    SUV: { icon: '🚙', seats: 6 },
                  }[v];
                  const fare = vehicleFares[v];
                  const isSelected = vehicleType === v;

                  // The backend gives one real fare estimate per
                  // vehicle type, not two - this range is a
                  // presentational band around that single real number
                  // (same idea Uber/Ola use to account for traffic/
                  // surge uncertainty), not two independently computed
                  // figures.
                  const fareLow = fare != null ? Math.round(fare * 0.92) : null;
                  const fareHigh = fare != null ? Math.round(fare * 1.15) : null;

                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleVehicleTypeChange(v)}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '12px 14px', borderRadius: 14, textAlign: 'left',
                        background: isSelected ? 'rgba(255,201,60,0.08)' : 'var(--navy-800)',
                        border: isSelected ? '1.5px solid var(--signal-yellow)' : '1.5px solid var(--line)',
                        transition: 'all 0.15s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 22 }}>{meta.icon}</span>
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 700 }}>{v}</div>
                          <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
                            {routeInfo ? `${routeInfo.durationMinutes} min · ${routeInfo.distanceKm} km · ` : ''}{meta.seats} seat{meta.seats > 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {vehicleFaresLoading ? '...' : fareLow != null ? `₹${fareLow}–${fareHigh}` : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field-group">
              <label className="label">{t('booking.ride_type')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  disabled={!!pendingMatch}
                  onClick={() => {
                    setRideType('NORMAL');
                    setAppliedCoupon(null);
                    // Normal ride = no shared-ride results or notices left on screen.
                    setBookingResult(null);
                    setMatches([]);
                    setSelectedMatchId(null);
                    setMatchNotice('');
                    refreshVehicleFares(pickup, destination, 'NORMAL');
                  }}
                  className={rideType === 'NORMAL' ? 'btn-primary' : 'btn-secondary'}
                  style={{ flex: 1 }}
                >
                  {t('booking.normal')}
                </button>
                {vehicleType !== 'BIKE' && (
                  <button
                    type="button"
                    disabled={!!pendingMatch}
                    onClick={() => { setRideType('SHARED'); setAppliedCoupon(null); refreshVehicleFares(pickup, destination, 'SHARED'); }}
                    className={rideType === 'SHARED' ? 'btn-primary' : 'btn-secondary'}
                    style={{ flex: 1 }}
                  >
                    {t('booking.shared')}
                  </button>
                )}
              </div>
              {vehicleType === 'BIKE' && (
                <p className="field-hint muted" style={{ marginTop: 6 }}>Bike rides are normal rides only (one passenger).</p>
              )}
            </div>

            {(pickup || destination) && (
              <div style={{ marginBottom: 16 }}>
                <MapView
                  pickup={pickup}
                  destination={destination}
                  routeGeometry={routeInfo?.routeGeometry}
                />
              </div>
            )}

            {loadingEstimate && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>}
            {estimateError && <p className="error-text">{estimateError}</p>}

            {/* Fare card: shows ONLY the box matching the currently
                selected ride type (Normal or Shared), not both side by
                side. Previously both fare boxes always rendered
                regardless of which Ride Type button was active, which
                was confusing when "Normal" was selected but a Shared
                fare was still shown right next to it. */}
            {routeInfo && fareInfo && (
              <div className="card" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
                  <span style={{ color: 'var(--paper-dim)' }}>{t('booking.distance')}</span>
                  <span>{routeInfo.distanceKm} km</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
                  <span style={{ color: 'var(--paper-dim)' }}>{t('booking.estimated_time')}</span>
                  <span>{routeInfo.durationMinutes} min</span>
                </div>
                {rideType === 'NORMAL' ? (
                  <div style={{ background: 'var(--navy-800)', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: 'var(--paper-dim)', textTransform: 'uppercase' }}>
                      {t('booking.normal_fare')}
                    </div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>
                      ₹{fareInfo.normalEstimatedFare}
                    </div>
                  </div>
                ) : (
                  <div style={{ background: 'rgba(45,217,181,0.1)', border: '1px solid var(--transit-mint)', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: 'var(--paper-dim)', textTransform: 'uppercase' }}>
                      {t('booking.shared_fare')}
                    </div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--transit-mint)' }}>
                      ₹{fareInfo.sharedEstimatedFare}
                    </div>
                  </div>
                )}
              </div>
            )}

            {routeInfo && fareInfo && (
              <div style={{ marginBottom: 16 }}>
                {offers.length > 0 && !appliedCoupon && (
                  <div className="offers-strip">
                    {offers.map((o) => (
                      <div key={o.code} className="offer-chip" onClick={() => handleApplyCoupon(o.code)}>
                        <span className="offer-chip-code">{o.code}</span>
                        <span className="offer-chip-desc">{o.description}</span>
                      </div>
                    ))}
                  </div>
                )}

                {appliedCoupon ? (
                  <div className="coupon-applied">
                    <span>
                      🎉 <strong>{appliedCoupon.code}</strong> applied — save{' '}
                      <span className="discount">₹{appliedCoupon.discountAmount}</span>
                    </span>
                    <button type="button" className="coupon-remove" onClick={handleRemoveCoupon}>Remove</button>
                  </div>
                ) : (
                  <div className="coupon-row">
                    <input
                      type="text"
                      placeholder="Have a coupon code?"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ width: 'auto', padding: '10px 18px' }}
                      onClick={() => handleApplyCoupon()}
                      disabled={!couponInput.trim() || couponLoading}
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </div>
                )}
                {couponError && <p className="error-text" style={{ marginTop: 4 }}>{couponError}</p>}

                {appliedCoupon && (
                  <div className="card" style={{ marginTop: 10, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: 'var(--paper-dim)', textTransform: 'uppercase', marginBottom: 4 }}>
                      Fare after discount
                    </div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--transit-mint)' }}>
                      ₹{appliedCoupon.finalFare}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              onClick={handleBook}
              disabled={!pickup || !destination || booking}
              style={{
                borderRadius: 999,
                boxShadow: (!pickup || !destination || booking) ? 'none' : '0 6px 18px rgba(255,201,60,0.35)',
              }}
            >
              {booking ? t('common.loading') : (rideType === 'NORMAL' ? t('booking.book_normal') : t('booking.find_ride'))}
            </button>
            {(!pickup || !destination) && (
              <p className="field-hint muted" style={{ textAlign: 'center', marginTop: 8 }}>
                Select both a pickup and a destination from the search suggestions to enable booking.
              </p>
            )}

            {bookingError && <p className="error-text">{bookingError}</p>}

            {bookingResult && (
              <div className="card" style={{ marginTop: 16 }}>
                <p style={{ fontSize: 13, color: 'var(--transit-mint)', marginBottom: 8 }}>
                  Ride requested successfully (Ride #{bookingResult.rideId})
                </p>
                {rideType === 'SHARED' && (
                  <p style={{ fontSize: 12, color: 'var(--paper-dim)' }}>
                    {bookingResult.matchesFound > 0
                      ? `${bookingResult.matchesFound} compatible passenger(s) found.`
                      : 'Searching for compatible passengers to share with...'}
                  </p>
                )}
              </div>
            )}

            {matchNotice && (
              <p style={{ fontSize: 12.5, color: 'var(--paper-dim)', marginTop: 12 }}>{matchNotice}</p>
            )}

            {pendingMatch && (
              <div className="card" style={{ marginTop: 16, borderColor: 'var(--signal-yellow)' }}>
                <div className="label">⏳ Request sent</div>
                <p style={{ fontSize: 13, marginBottom: 10 }}>
                  Waiting for your co-passenger to accept
                  {pendingMatch.secondsLeft > 0 ? ` (about ${Math.ceil(pendingMatch.secondsLeft / 60)} min left)` : ''}.
                  Once they accept, the trip goes to drivers.
                </p>
                <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={handleCancelRequest}>
                  Cancel request
                </button>
              </div>
            )}

            {matches.length > 0 && !pendingMatch && (
              <div style={{ marginTop: 16 }}>
                <div className="label">🤖 AI Match Results</div>

                {bookingResult?.fare?.estimatedSaving > 0 && (
                  <div style={{
                    background: 'rgba(22,163,138,0.12)', border: '1px solid var(--transit-mint)',
                    borderRadius: 10, padding: '10px 14px', marginBottom: 12,
                    fontSize: 13, fontWeight: 600, color: 'var(--transit-mint)', textAlign: 'center',
                  }}>
                    💰 You save ₹{Number(bookingResult.fare.estimatedSaving).toFixed(0)} by sharing this ride
                  </div>
                )}

                {matches.map((m, idx) => {
                  const fare = m.otherRideSharedFare ?? m.otherRideEstimatedFare;
                  const pickupKm = m.pickup_distance_km != null ? parseFloat(m.pickup_distance_km) : null;
                  const detourKm = m.detour_extra_km != null ? parseFloat(m.detour_extra_km) : null;
                  const scorePct = parseFloat(m.match_score);
                  const letter = String.fromCharCode(65 + idx);
                  const avatarColor = idx % 2 === 0 ? 'var(--signal-yellow)' : 'var(--transit-mint)';
                  const avatarTextColor = idx % 2 === 0 ? 'var(--ink)' : '#FFFFFF';
                  const badgeBg = scorePct >= 90 ? '#E1F5EE' : '#FAEEDA';
                  const badgeColor = scorePct >= 90 ? '#0F6E56' : '#854F0B';
                  return (
                    <div
                      key={m.match_id}
                      className="card"
                      onClick={() => setSelectedMatchId(m.match_id)}
                      style={{
                        marginBottom: 12, padding: 14, cursor: 'pointer',
                        borderColor: selectedMatchId === m.match_id ? 'var(--signal-yellow)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                        <div style={{
                          width: 40, height: 40, borderRadius: '50%', background: avatarColor,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontFamily: 'var(--font-display)', fontWeight: 600, color: avatarTextColor, flexShrink: 0,
                        }}>
                          {letter}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>Passenger {letter}</div>
                          <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>AI-matched co-passenger</div>
                        </div>
                        <span style={{
                          background: badgeBg, color: badgeColor, fontSize: 12, fontWeight: 600,
                          padding: '4px 10px', borderRadius: 20, whiteSpace: 'nowrap',
                        }}>
                          {scorePct.toFixed(0)}% match
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                        <div style={{ background: 'var(--navy-900)', borderRadius: 8, padding: 8 }}>
                          <div style={{ fontSize: 10, color: 'var(--paper-dim)' }}>Pickup distance</div>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{pickupKm != null ? `${pickupKm.toFixed(1)} km` : '—'}</div>
                        </div>
                        <div style={{ background: 'var(--navy-900)', borderRadius: 8, padding: 8 }}>
                          <div style={{ fontSize: 10, color: 'var(--paper-dim)' }}>Route overlap</div>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{parseFloat(m.route_overlap).toFixed(0)}%</div>
                        </div>
                        <div style={{ background: 'var(--navy-900)', borderRadius: 8, padding: 8 }}>
                          <div style={{ fontSize: 10, color: 'var(--paper-dim)' }}>Detour</div>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{detourKm != null ? `+${detourKm.toFixed(1)} km` : '—'}</div>
                        </div>
                        <div style={{ background: 'var(--navy-900)', borderRadius: 8, padding: 8 }}>
                          <div style={{ fontSize: 10, color: 'var(--paper-dim)' }}>Est. fare</div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--transit-mint)' }}>
                            {fare != null ? `₹${parseFloat(fare).toFixed(0)}` : '—'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={selectedMatchId === m.match_id ? 'btn-primary' : 'btn-secondary'}
                        style={{ width: '100%' }}
                        onClick={() => setSelectedMatchId(m.match_id)}
                      >
                        {selectedMatchId === m.match_id ? `● Selected — Passenger ${letter}` : `○ Select Passenger ${letter}`}
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  disabled={!selectedMatchId || requestSending}
                  onClick={handleSendRequest}
                >
                  {requestSending
                    ? t('common.loading')
                    : selectedMatchId
                      ? `Send request to Passenger ${String.fromCharCode(65 + matches.findIndex((x) => x.match_id === selectedMatchId))}`
                      : 'Select one co-passenger'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="panel">
            <div className="panel-title">Active ride</div>
            {ridesLoading ? (
              <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
            ) : activeRide ? (
              <div className="card">
                <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 6 }}>Ride #{activeRide.ride_id}</div>
                <div style={{ fontSize: 13, marginBottom: 4 }}>Status: <strong>{activeRide.status.replaceAll('_', ' ')}</strong></div>
                <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{activeRide.ride_type} ride</div>
                {activeRide.passengers && activeRide.passengers.length > 1 && (
                  <div style={{ marginTop: 10, padding: 10, background: 'var(--navy-900)', borderRadius: 10, fontSize: 12.5 }}>
                    <div style={{ color: 'var(--paper-dim)', marginBottom: 4 }}>Shared with</div>
                    {activeRide.passengers.map((p) => (
                      <div key={p.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{p.isMe ? `You (${p.name})` : p.name}</span>
                        <strong>₹{Number(p.fare).toFixed(0)}</strong>
                      </div>
                    ))}
                  </div>
                )}
                {activeRide.driverUserId && <RideStatusStepper status={activeRide.status} />}

                {activeRide.driverUserId && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed var(--line)', display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{
                      width: 52, height: 52, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
                      background: 'var(--navy-900)', border: '1px solid var(--line)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
                    }}>
                      {activeRide.driverAvatarPath ? (
                        <img src={`${FILE_BASE_URL}${activeRide.driverAvatarPath}`} alt={activeRide.driverName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : '🧑'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>{activeRide.driverName}</div>
                        <FavoriteDriverButton driverUserId={activeRide.driverUserId} />
                      </div>
                      <div style={{ marginTop: 2 }}>
                        <CounterpartRating userId={activeRide.driverUserId} />
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--paper-dim)', marginTop: 2 }}>
                        {activeRide.vehicleModel} &middot; {activeRide.vehicleNumber}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 2 }}>
                        Speaks: {SUPPORTED_LANGUAGES.find((l) => l.code === activeRide.driverLanguage)?.label || activeRide.driverLanguage}
                        {activeRide.driverPhone && ` · ${activeRide.driverPhone}`}
                      </div>
                    </div>
                    {activeRide.vehiclePhotoPath && (
                      <img
                        src={`${FILE_BASE_URL}${activeRide.vehiclePhotoPath}`}
                        alt="Vehicle"
                        style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--line)' }}
                      />
                    )}
                  </div>
                )}
                <ShareRideButton rideId={activeRide.ride_id} />
              </div>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No active ride right now.</p>
            )}
          </div>

          <div className="panel">
            <div className="panel-title">Most recent completed ride</div>
            {ridesLoading ? (
              <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
            ) : recentRide ? (
              <div className="card">
                <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 6 }}>Ride #{recentRide.ride_id}</div>
                <div style={{ fontSize: 13, marginBottom: 4 }}>{recentRide.distance_km ? `${recentRide.distance_km} km` : ''}</div>
                <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{recentRide.ride_type} ride</div>
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed var(--line)' }}>
                  <div className="label" style={{ marginBottom: 8 }}>Pay your fare</div>
                  {recentRide.passengers && recentRide.passengers.length > 1 ? (
                    <p style={{ fontSize: 13 }}>
                      Your share: <strong>₹{Number(recentRide.myFare ?? 0).toFixed(0)}</strong>. Pay your driver by scanning
                      their UPI QR code — each passenger pays their own share.
                    </p>
                  ) : (
                    <>
                      <RazorpayPaymentButton
                        rideId={recentRide.ride_id}
                        fareAmount={recentRide.ride_type === 'SHARED' ? recentRide.sharedEstimatedFare : recentRide.normalEstimatedFare}
                        passengerName={user?.fullName}
                        passengerEmail={user?.email}
                        passengerPhone={user?.phone}
                      />
                      <p style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 8 }}>
                        Or pay your driver directly by scanning their UPI QR code if they've shown one.
                      </p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No completed rides yet.</p>
            )}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}