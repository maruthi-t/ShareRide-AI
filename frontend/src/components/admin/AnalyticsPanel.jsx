// frontend/src/components/admin/AnalyticsPanel.jsx
// 📊 Analytics / 📝 Reports, matching the recommended admin menu.
// Real platform-wide KPIs (no charting library added - a lightweight
// CSS bar chart keeps this dependency-free).

import { useState, useEffect } from 'react';
import { getAnalyticsOverview } from '../../services/adminService.js';

export default function AnalyticsPanel() {
  const [data, setData] = useState(null);

  useEffect(() => {
    getAnalyticsOverview().then(setData);
  }, []);

  if (!data) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>;

  const KPI = [
    { icon: '🧍', label: 'Passengers', value: data.totalPassengers },
    { icon: '🚗', label: 'Drivers', value: data.totalDrivers },
    { icon: '🚕', label: 'Total Rides', value: data.total_rides },
    { icon: '✅', label: 'Completed', value: data.completed_rides },
    { icon: '❌', label: 'Cancelled', value: data.cancelled_rides },
    { icon: '🔗', label: 'Shared Rides', value: data.shared_rides },
    { icon: '📉', label: 'Cancellation Rate', value: `${data.cancellationRate}%` },
    { icon: '💰', label: 'Total Revenue', value: `₹${data.totalRevenue}` },
    { icon: '💳', label: 'Avg Transaction', value: `₹${data.avgTransactionValue}` },
    { icon: '💸', label: 'Passenger Savings (est.)', value: `₹${data.totalEstimatedSavings}` },
  ];

  const maxDaily = Math.max(1, ...data.dailyRides.map((d) => d.rides));

  return (
    <div>
      <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, paddingBottom: 20 }}>
        {KPI.map((k) => (
          <div key={k.label} className="stat-card">
            <div className="stat-icon">{k.icon}</div>
            <div className="stat-value">{k.value}</div>
            <div className="stat-label">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="label">Rides — Last 14 Days</div>
      {data.dailyRides.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No ride activity in this window yet.</p>}
      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 140, padding: '14px 14px 8px' }}>
        {data.dailyRides.map((d) => (
          <div key={d.day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div
              title={`${d.rides} rides`}
              style={{
                width: '100%',
                background: 'var(--transit-mint)',
                borderRadius: 3,
                height: `${Math.max(4, (d.rides / maxDaily) * 100)}px`,
              }}
            />
            <span style={{ fontSize: 9, color: 'var(--paper-dim)', writingMode: 'vertical-rl' }}>
              {new Date(d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}