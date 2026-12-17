// frontend/src/pages/passenger/RideHistory.jsx
// Wired to backend Step 13 (rides/cancel) and Step 16 (ratings).

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getMyRides, cancelRide } from '../../services/rideService.js';
import { submitRating } from '../../services/ratingService.js';
import StarRatingInput from '../../components/StarRatingInput.jsx';
import SidebarLayout from '../../components/SidebarLayout.jsx';

const CANCELLABLE_STATUSES = [
  'REQUESTED', 'MATCHING', 'MATCH_FOUND', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED',
];

export default function RideHistory() {
  const { t } = useTranslation();
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ratingRideId, setRatingRideId] = useState(null);
  const [stars, setStars] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    try {
      setRides(await getMyRides());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleCancel(rideId) {
    const reason = prompt('Reason for cancellation (optional):') || '';
    try {
      await cancelRide(rideId, reason);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || t('common.error'));
    }
  }

  function openRating(ride) {
    setRatingRideId(ride.ride_id);
    setStars(0);
    setReviewText('');
    setMessage('');
  }

  async function handleSubmitRating(ride) {
    if (stars < 1) return;
    setSubmitting(true);
    setMessage('');
    try {
      await submitRating(ride.ride_id, ride.driverUserId, stars, reviewText);
      setMessage('Thank you for your feedback!');
      setRatingRideId(null);
    } catch (err) {
      setMessage(err.response?.data?.error || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SidebarLayout title="My Rides" subtitle="Your ride history and active bookings" showBack>
      {loading && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>}
      {!loading && rides.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No rides yet.</p>}

      {rides.map((ride) => (
        <div key={ride.ride_id} className="card" style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 13, marginBottom: 4 }}>{ride.pickupAddress} &rarr; {ride.destAddress}</p>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--paper-dim)', marginBottom: 8 }}>
            <span>{ride.status}</span>
            <span>{new Date(ride.requested_at).toLocaleDateString()}</span>
          </div>

          {CANCELLABLE_STATUSES.includes(ride.status) && (
            <button
              className="btn-secondary"
              style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
              onClick={() => handleCancel(ride.ride_id)}
            >
              Cancel Ride
            </button>
          )}

          {ride.status === 'RIDE_COMPLETED' && ride.driverUserId && (
            ratingRideId === ride.ride_id ? (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                <StarRatingInput value={stars} onChange={setStars} />
                <input
                  type="text"
                  placeholder="Optional review..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  style={{ marginTop: 8, marginBottom: 8, fontSize: 12 }}
                />
                {message && <p style={{ fontSize: 12, color: 'var(--transit-mint)', marginBottom: 8 }}>{message}</p>}
                <button
                  className="btn-primary"
                  style={{ fontSize: 12, padding: '8px 12px', width: 'auto' }}
                  onClick={() => handleSubmitRating(ride)}
                  disabled={submitting || stars < 1}
                >
                  {submitting ? t('common.loading') : 'Submit Rating'}
                </button>
              </div>
            ) : (
              <button
                className="btn-secondary"
                style={{ fontSize: 11, padding: '6px 10px', width: 'auto', marginTop: 8 }}
                onClick={() => openRating(ride)}
              >
                Rate this ride
              </button>
            )
          )}
        </div>
      ))}
    </SidebarLayout>
  );
}