// frontend/src/components/admin/RidesPanel.jsx
// 🚕 Rides -> Active / Completed / Cancelled, matching the recommended
// admin menu. Read-only operational view (real data from the rides,
// locations, and fare_calculations tables).

import { useState, useEffect } from 'react';
import { listRides } from '../../services/adminService.js';

const TABS = [
  { key: 'ACTIVE', label: 'Active', icon: '🟢' },
  { key: 'COMPLETED', label: 'Completed', icon: '✅' },
  { key: 'CANCELLED', label: 'Cancelled', icon: '❌' },
];

export default function RidesPanel() {
  const [tab, setTab] = useState('ACTIVE');
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    listRides(tab).then(setRides).finally(() => setLoading(false));
  }, [tab]);

  return (
    <div>
      <div className="admin-tab-row">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`admin-tab ${tab === t.key ? 'active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>}
      {!loading && rides.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No rides in this category.</p>}

      {!loading && rides.map((r) => (
        <div key={r.ride_id} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>Ride #{r.ride_id} &middot; {r.ride_type}{r.requested_vehicle_type ? ` (${r.requested_vehicle_type})` : ''}</span>
            <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{r.status}</span>
          </div>
          <div style={{ fontSize: 12, marginBottom: 3 }}>📍 {r.pickup_address}</div>
          <div style={{ fontSize: 12, marginBottom: 6 }}>🏁 {r.destination_address}</div>
          <div style={{ fontSize: 11.5, color: 'var(--paper-dim)' }}>
            Passenger: {r.passenger_name}{r.driver_name ? ` · Driver: ${r.driver_name}` : ' · No driver assigned yet'}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--paper-dim)', marginTop: 2 }}>
            {r.distance_km ? `${r.distance_km} km` : ''}{r.duration_minutes ? ` · ${r.duration_minutes} min` : ''}
            {(r.final_fare ?? r.normal_estimated_fare) && ` · ₹${r.final_fare ?? r.normal_estimated_fare}`}
          </div>
          {r.status === 'CANCELLED' && r.cancellation_reason && (
            <div style={{ fontSize: 11.5, color: '#E5484D', marginTop: 6 }}>Cancelled: {r.cancellation_reason}</div>
          )}
          <div style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 6 }}>
            Requested {new Date(r.requested_at).toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}