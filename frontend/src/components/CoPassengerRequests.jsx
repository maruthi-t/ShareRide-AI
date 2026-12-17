// frontend/src/components/CoPassengerRequests.jsx
//
// Passenger B's side of a shared ride: when another passenger (A) picks B as
// their ONE co-passenger, B sees a request card here and can Accept or Decline.
// Shown at the top of the passenger dashboard; renders nothing when there is no
// pending request. Polls every few seconds (the app has no websockets).
//
// Privacy: only A's first name, rating and AREA-level pickup/drop are shown -
// never a phone number. Phone numbers are shared with the driver only.

import { useEffect, useState } from 'react';
import {
  getIncomingMatchRequests, acceptMatchRequest, declineMatchRequest,
} from '../services/rideService.js';

const POLL_MS = 5000;

function money(n) {
  return n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function CoPassengerRequests({ onChanged }) {
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      setRequests(await getIncomingMatchRequests());
    } catch {
      // Polling is best-effort - ignore a failed tick.
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  // Local 1-second countdown between polls so the timer looks live.
  useEffect(() => {
    const tick = setInterval(() => {
      setRequests((prev) => prev
        .map((r) => ({ ...r, secondsLeft: Math.max(0, r.secondsLeft - 1) }))
        .filter((r) => r.secondsLeft > 0));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  async function respond(matchId, action) {
    setBusyId(matchId);
    setError('');
    setNotice('');
    try {
      if (action === 'accept') {
        await acceptMatchRequest(matchId);
        setNotice('Shared ride confirmed! Waiting for a driver to accept the trip.');
      } else {
        await declineMatchRequest(matchId);
      }
      setRequests((prev) => prev.filter((r) => r.matchId !== matchId));
      if (onChanged) onChanged();
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
      load();
    } finally {
      setBusyId(null);
    }
  }

  if (requests.length === 0 && !notice && !error) return null;

  return (
    <div style={{ marginBottom: 16 }}>
      {notice && (
        <div className="card" style={{ marginBottom: 10, borderColor: 'var(--transit-mint)', fontSize: 13, color: 'var(--transit-mint)' }}>
          {notice}
        </div>
      )}
      {error && <p className="error-text">{error}</p>}

      {requests.map((r) => (
        <div
          key={r.matchId}
          className="card"
          style={{ marginBottom: 10, borderColor: 'var(--signal-yellow)', borderRadius: 18 }}
        >
          <div className="label" style={{ marginBottom: 6 }}>🤝 Co-passenger request</div>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>
            {r.requesterName} wants to share a ride with you
          </p>
          <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 10 }}>
            {r.requesterRating != null
              ? `⭐ ${r.requesterRating} (${r.requesterRatingCount} rating${r.requesterRatingCount === 1 ? '' : 's'})`
              : 'New rider · no ratings yet'}
          </p>

          <div style={{ fontSize: 13, marginBottom: 4 }}>📍 {r.requesterPickup}</div>
          <div style={{ fontSize: 13, marginBottom: 10 }}>🏁 {r.requesterDrop}</div>

          <div style={{ display: 'flex', gap: 16, fontSize: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <span>Route overlap: <strong>{r.routeOverlap != null ? `${r.routeOverlap.toFixed(0)}%` : '—'}</strong></span>
            <span>Your fare if sharing: <strong style={{ color: 'var(--transit-mint)' }}>{money(r.myFare)}</strong></span>
            <span>Expires in: <strong>{Math.floor(r.secondsLeft / 60)}:{String(r.secondsLeft % 60).padStart(2, '0')}</strong></span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button" className="btn-primary" style={{ flex: 1 }}
              disabled={busyId === r.matchId} onClick={() => respond(r.matchId, 'accept')}
            >
              Accept
            </button>
            <button
              type="button" className="btn-secondary" style={{ flex: 1 }}
              disabled={busyId === r.matchId} onClick={() => respond(r.matchId, 'decline')}
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}