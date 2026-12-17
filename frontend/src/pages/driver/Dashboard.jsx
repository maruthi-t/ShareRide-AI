// frontend/src/pages/driver/Dashboard.jsx
//
// Real driver dashboard wired to backend Steps 10 (demand AI), 13
// (ride lifecycle), 14 (document verification), and the earnings/
// vehicle summary endpoint. Shows one of three states depending on
// the driver's real status:
//   1. Not verified yet -> document checklist
//   2. Verified, has an active ride -> status progression + cancel
//   3. Verified, no active ride -> earnings, vehicle, AI zones, rides

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import SidebarLayout from '../../components/SidebarLayout.jsx';
import DocumentUpload from '../../components/DocumentUpload.jsx';
import StarRatingDisplay from '../../components/StarRatingDisplay.jsx';
import RideStatusStepper from '../../components/RideStatusStepper.jsx';
import MapView from '../../components/MapView.jsx';
import PaymentQRCode from '../../components/PaymentQRCode.jsx';
import CounterpartRating from '../../components/CounterpartRating.jsx';
import ShareRideButton from '../../components/ShareRideButton.jsx';
import WalletCard from '../../components/WalletCard.jsx';
import { getMyDocuments, getMySummary, uploadVehiclePhoto, setOnlineStatus, submitAppeal, updateLocation } from '../../services/driverService.js';
import { getRecommendedZones } from '../../services/demandService.js';
import { getRoute } from '../../services/mapService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getPaymentMethods } from '../../services/localWalletService.js';
import {
  getAvailableRides, acceptRide, updateRideStatus, cancelRide, getMyRides, getRideDetails,
  getRideTrip, markPassengerPaid,
} from '../../services/rideService.js';
import SharedTripCard, { TripStops } from '../../components/SharedTripCard.jsx';

// Mirrors backend rideService.ALLOWED_TRANSITIONS (Step 13) - the
// single next valid status a driver can move a ride to.
const NEXT_STATUS = {
  DRIVER_ASSIGNED: 'DRIVER_ARRIVING',
  DRIVER_ARRIVING: 'DRIVER_ARRIVED',
  DRIVER_ARRIVED: 'RIDE_STARTED',
  RIDE_STARTED: 'RIDE_COMPLETED',
};
const ACTIVE_STATUSES = ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'RIDE_STARTED'];
// A ride can still be cancelled up until it's actually started.
const CANCELLABLE_STATUSES = ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED'];

const VERIFICATION_LABEL = {
  PENDING: 'Not started', UNDER_REVIEW: 'Under review', VERIFIED: 'Verified', REJECTED: 'Rejected',
};
const RIDE_STATUS_STYLE = {
  RIDE_COMPLETED: { color: 'var(--transit-mint)', label: 'Completed' },
  CANCELLED: { color: '#E5484D', label: 'Cancelled' },
};

const FILE_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace('/api', '');

function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatHours(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return `${h}h ${m}m`;
}

export default function DriverDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const vehiclePhotoInputRef = useRef(null);

  const [verificationStatus, setVerificationStatus] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [documents, setDocuments] = useState([]);
  const [missingDocumentTypes, setMissingDocumentTypes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [zones, setZones] = useState([]);
  const [availableRides, setAvailableRides] = useState([]);
  const [pastRides, setPastRides] = useState([]);
  const [activeRide, setActiveRide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');
  const [tollAmount, setTollAmount] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [onlineToggling, setOnlineToggling] = useState(false);
  const [appealText, setAppealText] = useState('');
  const [appealSubmitting, setAppealSubmitting] = useState(false);
  const [appealError, setAppealError] = useState('');

  // Live map: driver's own GPS position, and (when there's an active
  // ride) the pickup/destination coordinates fetched separately since
  // GET /api/rides/my only returns formatted addresses, not lat/lng.
  const [driverPosition, setDriverPosition] = useState(null);
  const [activeRideGeo, setActiveRideGeo] = useState(null);

  // Post-ride payment collection: shown right after marking a ride
  // RIDE_COMPLETED, before returning to the normal dashboard view.
  const [collectingPayment, setCollectingPayment] = useState(null); // { ride, fare, trip? }
  // Trips the driver tapped "Reject" on - hidden from this driver's list for this session.
  const [dismissedRides, setDismissedRides] = useState([]);
  const [payingPassengerId, setPayingPassengerId] = useState(null);

  useEffect(() => {
    if (!navigator.geolocation) return;

    let lastSyncedAt = 0;
    const SYNC_INTERVAL_MS = 20000; // sync to backend at most every 20s, not on every GPS tick

    // watchPosition (not a one-shot getCurrentPosition) so the map and
    // backend both track the driver's REAL current location as it
    // changes - the old one-shot fetch only ran once on mount, so the
    // map stayed frozen at wherever the driver was when the page first
    // loaded, even after moving somewhere else entirely.
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setDriverPosition({ latitude, longitude });

        const now = Date.now();
        if (now - lastSyncedAt >= SYNC_INTERVAL_MS) {
          lastSyncedAt = now;
          updateLocation(latitude, longitude).catch(() => {}); // best-effort, non-blocking
        }
      },
      () => {}, // silently skip if permission denied — map falls back to default center
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 } // maximumAge: 0 forces a fresh fix, never a stale cached one
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const docsRes = await getMyDocuments();
      setVerificationStatus(docsRes.verificationStatus);
      setRejectionReason(docsRes.rejectionReason || '');
      setDocuments(docsRes.documents);
      setMissingDocumentTypes(docsRes.missingDocumentTypes || []);

      if (docsRes.verificationStatus === 'VERIFIED') {
        const [summaryRes, myRides] = await Promise.all([getMySummary(), getMyRides()]);
        setSummary(summaryRes);

        const active = myRides.find((r) => ACTIVE_STATUSES.includes(r.status));
        setActiveRide(active || null);
        setPastRides(myRides.filter((r) => ['RIDE_COMPLETED', 'CANCELLED'].includes(r.status)).slice(0, 5));

        if (active) {
          getRideDetails(active.ride_id)
            .then(async (ride) => {
              const pickup = { latitude: ride.pickupLat, longitude: ride.pickupLng };
              const destination = { latitude: ride.destLat, longitude: ride.destLng };
              // Fetch the real route polyline too, not just the two
              // endpoints - without this, the map only ever showed two
              // disconnected pins with no line joining them, unlike
              // the passenger's booking map which already draws this.
              let routeGeometry = null;
              try {
                const route = await getRoute(pickup.latitude, pickup.longitude, destination.latitude, destination.longitude);
                routeGeometry = route.routeGeometry;
              } catch {
                // Non-fatal - map still shows the two pins even without a route line
              }
              setActiveRideGeo({ pickup, destination, routeGeometry });
            })
            .catch(() => setActiveRideGeo(null));
        } else {
          setActiveRideGeo(null);
        }

        if (!active) {
          const [zonesRes, ridesRes] = await Promise.all([getRecommendedZones(), getAvailableRides()]);
          setZones(zonesRes.zones);
          setAvailableRides(ridesRes);
        }
      }
    } catch (err) {
      // Non-fatal - dashboard still renders whatever loaded successfully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function handleSubmitAppeal() {
    setAppealError('');
    if (!appealText.trim()) {
      setAppealError('Please explain what you\'d like reconsidered.');
      return;
    }
    setAppealSubmitting(true);
    try {
      await submitAppeal(appealText.trim());
      setAppealText('');
      await loadAll(); // status flips to UNDER_REVIEW, so the form naturally disappears
    } catch (err) {
      setAppealError(err?.response?.data?.error || 'Could not submit your appeal - try again.');
    } finally {
      setAppealSubmitting(false);
    }
  }

  async function handleAccept(rideId) {
    setActionLoading(true);
    setActionError('');
    try {
      await acceptRide(rideId);
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.error || t('common.error'));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAdvanceStatus() {
    if (!activeRide) return;
    const next = NEXT_STATUS[activeRide.status];
    if (!next) return;
    setActionLoading(true);
    setActionError('');
    try {
      await updateRideStatus(activeRide.ride_id, next, next === 'RIDE_COMPLETED' ? tollAmount : undefined);
      if (next === 'RIDE_COMPLETED') {
        setTollAmount('');
        if (activeRide.passengers && activeRide.passengers.length > 1) {
          // Shared trip: each passenger pays their own share.
          const trip = await getRideTrip(activeRide.ride_id);
          setCollectingPayment({ ride: activeRide, fare: trip.totalFare, trip });
        } else {
          const fare = activeRide.ride_type === 'SHARED' ? activeRide.sharedEstimatedFare : activeRide.normalEstimatedFare;
          setCollectingPayment({ ride: activeRide, fare });
        }
      } else {
        await loadAll();
      }
    } catch (err) {
      setActionError(err.response?.data?.error || t('common.error'));
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePassengerPaid(passengerId) {
    setPayingPassengerId(passengerId);
    setActionError('');
    try {
      await markPassengerPaid(collectingPayment.ride.ride_id, passengerId);
      setCollectingPayment((prev) => ({
        ...prev,
        trip: {
          ...prev.trip,
          passengers: prev.trip.passengers.map((p) => (p.passengerId === passengerId ? { ...p, paymentStatus: 'PAID' } : p)),
        },
      }));
    } catch (err) {
      setActionError(err.response?.data?.error || t('common.error'));
    } finally {
      setPayingPassengerId(null);
    }
  }

  async function handleFinishCollectingPayment() {
    setCollectingPayment(null);
    await loadAll();
  }

  async function handleToggleOnline() {
    if (!summary) return;
    setOnlineToggling(true);
    setActionError('');
    try {
      await setOnlineStatus(!summary.online.isOnline);
      const fresh = await getMySummary();
      setSummary(fresh);
    } catch (err) {
      setActionError(err.response?.data?.error || t('common.error'));
    } finally {
      setOnlineToggling(false);
    }
  }

  async function handleCancelActiveRide() {
    if (!activeRide) return;
    if (!confirm('Cancel this ride? The passenger will be notified.')) return;
    setActionLoading(true);
    setActionError('');
    try {
      await cancelRide(activeRide.ride_id, 'Cancelled by driver');
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.error || t('common.error'));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleVehiclePhotoChosen(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPhotoUploading(true);
    try {
      await uploadVehiclePhoto(file);
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Photo upload failed');
    } finally {
      setPhotoUploading(false);
    }
  }

  if (loading) {
    return (
      <SidebarLayout title="Dashboard">
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
      </SidebarLayout>
    );
  }

  if (collectingPayment) {
    // Pull the UPI ID straight from the driver's saved Payment Methods
    // (Profile > Payment Methods) - prefer whichever one is marked default.
    const savedMethods = getPaymentMethods(user?.userId);
    const upiMethod = savedMethods.find((m) => m.type === 'UPI' && m.isDefault) || savedMethods.find((m) => m.type === 'UPI');
    const driverUpi = upiMethod?.label || '';

    if (collectingPayment.trip) {
      const tripPassengers = collectingPayment.trip.passengers;
      const allPaid = tripPassengers.every((p) => p.paymentStatus === 'PAID');
      return (
        <SidebarLayout title="Collect Payment" subtitle="Shared trip completed — each passenger pays their own share">
          <div className="card" style={{ padding: '22px 18px' }}>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--paper-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
                Total fare
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 34, color: 'var(--signal-yellow)' }}>
                {money(collectingPayment.fare)}
              </div>
            </div>

            {tripPassengers.map((p) => (
              <div key={p.passengerId} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14, marginBottom: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Passenger {p.label} — {p.name}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24, margin: '4px 0 10px' }}>{money(p.fare)}</div>
                {p.paymentStatus === 'PAID' ? (
                  <div style={{ color: 'var(--transit-mint)', fontWeight: 700 }}>✅ Paid</div>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                      <PaymentQRCode
                        payeeName={user?.fullName}
                        payeeUpi={driverUpi}
                        amount={p.fare}
                        note={`ShareRide-AI ride #${collectingPayment.ride.ride_id} - ${p.name}`}
                        size={170}
                      />
                    </div>
                    <button
                      className="btn-primary"
                      disabled={payingPassengerId === p.passengerId}
                      onClick={() => handlePassengerPaid(p.passengerId)}
                    >
                      {payingPassengerId === p.passengerId ? t('common.loading') : `Payment received from ${p.name.split(' ')[0]}`}
                    </button>
                  </>
                )}
              </div>
            ))}

            {!driverUpi && (
              <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 12, textAlign: 'center' }}>
                Add a UPI ID under Profile &rarr; Payment Methods to generate a real collection QR code next time.
              </p>
            )}
            {actionError && <p className="error-text">{actionError}</p>}
            <button className="btn-primary" disabled={!allPaid} onClick={handleFinishCollectingPayment}>
              {allPaid ? 'All paid — back to dashboard' : 'Collect from every passenger to finish'}
            </button>
          </div>
        </SidebarLayout>
      );
    }

    return (
      <SidebarLayout title="Collect Payment" subtitle="Ride completed — have the passenger scan to pay">
        <div className="card" style={{ textAlign: 'center', padding: '28px 20px' }}>
          <div style={{ fontSize: 12, color: 'var(--paper-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
            Fare due
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 34, color: 'var(--signal-yellow)', marginBottom: 20 }}>
            {money(collectingPayment.fare)}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <PaymentQRCode
              payeeName={user?.fullName}
              payeeUpi={driverUpi}
              amount={collectingPayment.fare}
              note={`ShareRide-AI ride #${collectingPayment.ride.ride_id}`}
            />
          </div>

          {!driverUpi && (
            <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 16 }}>
              Add a UPI ID under Profile &rarr; Payment Methods to generate a real collection QR code next time.
            </p>
          )}

          <p style={{ fontSize: 13, color: 'var(--paper-dim)', marginBottom: 20 }}>
            {collectingPayment.ride.pickupAddress} &rarr; {collectingPayment.ride.destAddress}
          </p>

          <button className="btn-primary" onClick={handleFinishCollectingPayment}>
            Payment received — back to dashboard
          </button>
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout title="Dashboard" subtitle="Earnings, vehicle, rides, and recommended zones">
      <div
        className="card"
        style={{
          marginBottom: 16,
          borderColor: verificationStatus === 'VERIFIED' ? 'var(--transit-mint)' : 'var(--signal-yellow)',
        }}
      >
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--paper-dim)', marginBottom: 4 }}>
          Verification Status
        </div>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700,
          color: verificationStatus === 'VERIFIED' ? 'var(--transit-mint)' : 'var(--signal-yellow)',
        }}>
          {VERIFICATION_LABEL[verificationStatus] || verificationStatus}
        </div>
        {verificationStatus !== 'VERIFIED' && (
          <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginTop: 8, lineHeight: 1.5 }}>
            {missingDocumentTypes.length > 0
              ? `Upload all 5 required documents to move to review. Missing: ${missingDocumentTypes.join(', ')}.`
              : verificationStatus === 'UNDER_REVIEW'
                ? "All documents submitted. An admin reviews each one and approves your account — you'll get a notification once you're verified."
                : verificationStatus === 'REJECTED'
                  ? 'Your verification was rejected. Check the notes below and re-upload the affected document(s).'
                  : 'Upload your documents below. An admin will review them before you can accept rides.'}
          </p>
        )}

        {verificationStatus === 'REJECTED' && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            {rejectionReason && (
              <p style={{ fontSize: 12.5, marginBottom: 10 }}>
                <strong>Reason given:</strong> {rejectionReason}
              </p>
            )}
            <div className="label" style={{ marginBottom: 6 }}>Submit an appeal</div>
            <textarea
              placeholder="Explain what you've fixed or why this should be reconsidered..."
              value={appealText}
              onChange={(e) => setAppealText(e.target.value)}
              rows={3}
              style={{ width: '100%', marginBottom: 8, resize: 'vertical' }}
            />
            {appealError && <p className="error-text" style={{ marginBottom: 8 }}>{appealError}</p>}
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={handleSubmitAppeal}
              disabled={appealSubmitting}
            >
              {appealSubmitting ? 'Submitting...' : 'Submit Appeal'}
            </button>
            <p style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 6 }}>
              Submitting an appeal puts your account back under review and notifies the admin team.
            </p>
          </div>
        )}
      </div>

      {verificationStatus === 'VERIFIED' && summary && (
        <div
          className="card"
          style={{
            marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            borderColor: summary.online.isOnline ? 'var(--transit-mint)' : 'var(--line)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              width: 10, height: 10, borderRadius: '50%',
              background: summary.online.isOnline ? 'var(--transit-mint)' : 'var(--paper-dim)',
              boxShadow: summary.online.isOnline ? '0 0 8px var(--transit-mint)' : 'none',
            }} />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
                {summary.online.isOnline ? "You're Online" : "You're Offline"}
              </div>
              <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
                Online today: {formatHours(summary.online.onlineSecondsToday)}
                {summary.online.earningsPerHourToday != null && ` · ${money(summary.online.earningsPerHourToday)}/hr`}
              </div>
            </div>
          </div>
          <button
            type="button"
            className={summary.online.isOnline ? 'btn-secondary' : 'btn-primary'}
            style={{ width: 'auto', padding: '8px 16px', fontSize: 12 }}
            onClick={handleToggleOnline}
            disabled={onlineToggling}
          >
            {onlineToggling ? '...' : summary.online.isOnline ? 'Go Offline' : 'Go Online'}
          </button>
        </div>
      )}

      {verificationStatus === 'VERIFIED' && <WalletCard />}

      {verificationStatus !== 'VERIFIED' && (
        <>
          <div className="label" style={{ marginBottom: 8 }}>Required Documents</div>
                    <DocumentUpload documents={documents} onUploaded={loadAll} />
        </>
      )}

      {verificationStatus === 'VERIFIED' && summary && (
        <>
          <div className="dash-stats" style={{ marginBottom: 16 }}>
            <div className="dash-stat-card">
              <span className="stat-icon">💰</span>
              <div className="stat-value">{money(summary.earnings.today)}</div>
              <div className="stat-label">Today's Earnings</div>
            </div>
            <div className="dash-stat-card">
              <span className="stat-icon">📅</span>
              <div className="stat-value">{money(summary.earnings.month)}</div>
              <div className="stat-label">This Month</div>
            </div>
            <div className="dash-stat-card">
              <span className="stat-icon">🚗</span>
              <div className="stat-value">{summary.rideCounts.total}</div>
              <div className="stat-label">Total Rides</div>
            </div>
            <div className="dash-stat-card">
              <span className="stat-icon">✅</span>
              <div className="stat-value">{summary.rideCounts.completed}</div>
              <div className="stat-label">Completed</div>
            </div>
          </div>

          {(summary.performance.acceptanceRate != null || summary.performance.cancellationRate != null) && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="label" style={{ marginBottom: 10 }}>Performance</div>
              <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>Acceptance rate</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, color: 'var(--transit-mint)' }}>
                    {summary.performance.acceptanceRate != null ? `${summary.performance.acceptanceRate}%` : '—'}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--paper-dim)' }}>
                    {summary.performance.acceptedCount} of {summary.performance.offeredCount} offered rides
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>Cancellation rate</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, color: summary.performance.cancellationRate > 15 ? '#E5484D' : 'var(--paper)' }}>
                    {summary.performance.cancellationRate != null ? `${summary.performance.cancellationRate}%` : '—'}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--paper-dim)' }}>
                    {summary.performance.cancelledByDriverCount} rides you cancelled
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 10, color: 'var(--paper-dim)', fontStyle: 'italic', marginTop: 10 }}>
                Acceptance rate counts rides that appeared in your available-rides list starting from when this tracking was added — earlier rides aren't included.
              </p>
            </div>
          )}

          {summary.vehicle && (
            <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{
                width: 84, height: 84, borderRadius: 12, overflow: 'hidden', flexShrink: 0,
                background: 'var(--navy-900)', border: '1px solid var(--line)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {summary.vehicle.photoPath ? (
                  <img src={`${FILE_BASE_URL}${summary.vehicle.photoPath}`} alt="Vehicle" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: 28 }}>🚗</span>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
                  {summary.vehicle.vehicleModel}
                </div>
                <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>
                  {summary.vehicle.vehicleType} &middot; {summary.vehicle.vehicleNumber} &middot; {summary.vehicle.seatCapacity} seats
                </div>
                                <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 2 }}>
                  Licence: {summary.licenseNumber}
                </div>
                <div style={{ marginTop: 6 }}>
                  <StarRatingDisplay rating={summary.rating?.average} count={summary.rating?.count} />
                </div>
              </div>
              <div>
                <input
                  ref={vehiclePhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={handleVehiclePhotoChosen}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ width: 'auto', padding: '7px 12px', fontSize: 11.5 }}
                  onClick={() => vehiclePhotoInputRef.current?.click()}
                  disabled={photoUploading}
                >
                  {photoUploading ? 'Uploading...' : summary.vehicle.photoPath ? 'Replace Photo' : 'Add Photo'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {verificationStatus === 'VERIFIED' && activeRide && (
        <div className="card" style={{
          marginBottom: 16, borderColor: 'var(--transit-mint)', borderRadius: 20,
          boxShadow: '0 8px 24px rgba(22,163,138,0.15)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%', background: 'var(--transit-mint)',
              boxShadow: '0 0 0 4px rgba(22,163,138,0.25)',
            }} />
            <div className="label" style={{ margin: 0 }}>Current Ride</div>
          </div>
          <p style={{ fontSize: 13.5, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>📍 {activeRide.pickupAddress}</span>
          </p>
          <p style={{ fontSize: 13.5, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>🏁 {activeRide.destAddress}</span>
          </p>
          {activeRide.passengerName && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{activeRide.passengerName}</span>
              <CounterpartRating userId={activeRide.passengerUserId} size={12} />
            </div>
          )}
          {activeRide.passengers && activeRide.passengers.length > 1 && <TripStops ride={activeRide} />}
          {activeRideGeo && (
            <div style={{ marginBottom: 12 }}>
              <MapView pickup={activeRideGeo.pickup} destination={activeRideGeo.destination} routeGeometry={activeRideGeo.routeGeometry} />
            </div>
          )}
          <RideStatusStepper status={activeRide.status} />
          {actionError && <p className="error-text">{actionError}</p>}
          {activeRide.status === 'RIDE_STARTED' && (
            <div style={{ marginBottom: 10 }}>
              <label className="label" style={{ marginBottom: 4 }}>Toll/parking paid (optional)</label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="₹0"
                value={tollAmount}
                onChange={(e) => setTollAmount(e.target.value)}
                style={{ width: '100%' }}
              />
              <p style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 4 }}>
                Added on top of the fare if you paid a toll or parking fee on this trip.
              </p>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-primary"
              style={{
                flex: 1, borderRadius: 999,
                boxShadow: actionLoading ? 'none' : '0 6px 18px rgba(22,163,138,0.35)',
              }}
              onClick={handleAdvanceStatus}
              disabled={actionLoading}
            >
              {actionLoading ? t('common.loading') : {
                DRIVER_ASSIGNED: 'Start Heading to Pickup',
                DRIVER_ARRIVING: 'Mark as Arrived',
                DRIVER_ARRIVED: 'Start Ride',
                RIDE_STARTED: 'Complete Ride',
              }[activeRide.status]}
            </button>
            {CANCELLABLE_STATUSES.includes(activeRide.status) && (
              <button className="btn-secondary" style={{ flex: 1, borderRadius: 999 }} onClick={handleCancelActiveRide} disabled={actionLoading}>
                Cancel Ride
              </button>
            )}
          </div>
          <ShareRideButton rideId={activeRide.ride_id} />
        </div>
      )}

      {verificationStatus === 'VERIFIED' && !activeRide && (
        <>
          <div style={{ marginBottom: 20 }}>
            <div className="label" style={{ marginBottom: 8 }}>Your Location & Demand Zones</div>
            <MapView pickup={driverPosition} destination={null} zoneMarkers={zones} pulseOwnLocation height={260} />
            {zones.length > 0 && (
              <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 10.5, color: 'var(--paper-dim)' }}>
                <span>🟢 High demand</span>
                <span>🟡 Medium demand</span>
                <span>⚪ Low demand</span>
              </div>
            )}
          </div>

          {zones.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <div className="label">AI Recommended Zone</div>
              {zones.slice(0, 3).map((z, i) => (
                <div key={z.zoneName} className="card" style={{ marginBottom: 8, borderColor: i === 0 ? 'var(--signal-yellow)' : 'var(--line)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>{z.zoneName}</div>
                      <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{z.recommendedTimeWindow}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        fontSize: 11, fontWeight: 700,
                        color: z.demandLevel === 'HIGH' ? 'var(--transit-mint)' : z.demandLevel === 'MEDIUM' ? 'var(--signal-yellow)' : 'var(--paper-dim)',
                      }}>
                        {z.demandLevel}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>~{z.predictedRequestCount} requests</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="label">Available Ride Requests</div>
          {actionError && <p className="error-text">{actionError}</p>}
          {availableRides.length === 0 && (
            <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No ride requests available right now for your vehicle type.</p>
          )}
          {availableRides.map((r) => {
            if (dismissedRides.includes(r.ride_id)) return null;
            if (r.passengers && r.passengers.length > 1) {
              return (
                <SharedTripCard
                  key={r.ride_id}
                  ride={r}
                  disabled={actionLoading}
                  onAccept={handleAccept}
                  onReject={(id) => setDismissedRides((prev) => [...prev, id])}
                />
              );
            }
            const fare = r.ride_type === 'SHARED' ? r.sharedEstimatedFare : r.normalEstimatedFare;
            return (
              <div key={r.ride_id} className="card" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <p style={{ fontSize: 13, marginBottom: 4, flex: 1 }}>{r.pickupAddress} &rarr; {r.destAddress}</p>
                  {fare != null && (
                    <div style={{
                      fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17,
                      color: 'var(--signal-yellow)', whiteSpace: 'nowrap',
                    }}>
                      {money(fare)}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{r.distance_km} km &middot; {r.ride_type}</span>
                  <button
                    className="btn-primary"
                    style={{ width: 'auto', padding: '8px 16px', fontSize: 12 }}
                    onClick={() => handleAccept(r.ride_id)}
                    disabled={actionLoading}
                  >
                    Accept
                  </button>
                </div>
              </div>
            );
          })}

          <div className="label" style={{ marginTop: 24 }}>Recent Ride History</div>
          {pastRides.length === 0 && (
            <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No completed or cancelled rides yet.</p>
          )}
          {pastRides.map((r) => {
            const status = RIDE_STATUS_STYLE[r.status] || { color: 'var(--paper-dim)', label: r.status };
            return (
              <div key={r.ride_id} className="card" style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{
                    fontSize: 10.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
                    color: status.color, border: `1px solid ${status.color}`, borderRadius: 999, padding: '2px 8px',
                  }}>
                    {status.label}
                  </span>
                  {r.completed_at && (
                    <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{new Date(r.completed_at).toLocaleDateString()}</span>
                  )}
                </div>
                <p style={{ fontSize: 13 }}>{r.pickupAddress} &rarr; {r.destAddress}</p>
              </div>
            );
          })}
        </>
      )}
    </SidebarLayout>
  );
}