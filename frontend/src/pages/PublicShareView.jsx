// frontend/src/pages/PublicShareView.jsx
// Public page - NOT wrapped in ProtectedRoute. Lets family/friends
// without an account view basic ride info via the token generated in
// Safety.jsx, using backend Step 15's public /safety/share/:token endpoint.

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api.js';
import BackButton from '../components/BackButton.jsx';

export default function PublicShareView() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/safety/share/${token}`)
      .then((res) => setInfo(res.data))
      .catch((err) => setError(err.response?.data?.error || 'This link is invalid or has expired.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) return <div className="app-shell">Loading...</div>;
  if (error) return <div className="app-shell"><p className="error-text">{error}</p></div>;

  return (
    <div className="app-shell">
      <BackButton fallback="/" />
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 4 }}>Ride Tracking</h1>
      <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginBottom: 20 }}>{info.disclaimer}</p>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Status</div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: 'var(--transit-mint)' }}>
          {info.status}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Route</div>
        <p style={{ fontSize: 13 }}>{info.pickupAddress} &rarr; {info.destAddress}</p>
      </div>

      {info.driverName && (
        <div className="card">
          <div className="label">Driver</div>
          <p style={{ fontSize: 13 }}>{info.driverName}</p>
          {info.vehicle_model && (
            <p style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{info.vehicle_model} &middot; {info.vehicle_number}</p>
          )}
        </div>
      )}
    </div>
  );
}