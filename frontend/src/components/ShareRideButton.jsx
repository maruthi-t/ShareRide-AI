// frontend/src/components/ShareRideButton.jsx
//
// Generates a real share link via the existing (previously unused)
// POST /api/safety/ride/:rideId/share-link endpoint, and shows it for
// copying. This is the real feature the "Share live location during
// rides" Settings toggle now gates: if the user has turned it off,
// this renders a note instead of the button, and the app never calls
// the endpoint on their behalf.

import { useState, useEffect } from 'react';
import { createShareLink } from '../services/safetyService.js';
import { getSettings } from '../services/settingsService.js';

export default function ShareRideButton({ rideId }) {
  const [allowed, setAllowed] = useState(true);
  const [checked, setChecked] = useState(false);
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getSettings()
      .then((s) => setAllowed(s.shareLiveLocation !== false))
      .catch(() => setAllowed(true))
      .finally(() => setChecked(true));
  }, []);

  async function handleGenerate() {
    setLoading(true);
    setError('');
    try {
      const res = await createShareLink(rideId);
      setLink(`${window.location.origin}/share/${res.shareToken}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create a share link right now.');
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (!checked) return null;

  if (!allowed) {
    return (
      <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 8 }}>
        Live location sharing is off. Turn it on in Profile &rarr; Settings to generate a share link.
      </p>
    );
  }

  if (link) {
    return (
      <div style={{ marginTop: 10 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            style={{ flex: 1, fontSize: 11, padding: '6px 8px' }}
          />
          <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '6px 10px', fontSize: 11 }} onClick={handleCopy}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <p style={{ fontSize: 10, color: 'var(--paper-dim)', marginTop: 4 }}>
          Link expires in 6 hours. Anyone with it can see this ride's live status without an account.
        </p>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        className="btn-secondary"
        style={{ width: 'auto', padding: '6px 12px', fontSize: 11 }}
        onClick={handleGenerate}
        disabled={loading}
      >
        {loading ? 'Generating…' : '🔗 Share live location'}
      </button>
      {error && <p className="error-text" style={{ fontSize: 11, marginTop: 4 }}>{error}</p>}
    </div>
  );
}
