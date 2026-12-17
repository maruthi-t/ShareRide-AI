// frontend/src/components/admin/MatchingStatsPanel.jsx
// 🤖 AI Matching -> Match Statistics & Matching Performance, matching
// the recommended admin menu. Real aggregates from the ride_matches
// table (populated by ml-service/matching/matching_model.py).

import { useState, useEffect } from 'react';
import { getMatchingStats } from '../../services/adminService.js';

export default function MatchingStatsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMatchingStats().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>;
  if (!data) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No matching data yet.</p>;

  const { overall, byModelVersion, sharedRidesBooked, recentMatches } = data;

  const KPI = [
    { icon: '🔗', label: 'Total Matches Computed', value: overall.total_matches ?? 0 },
    { icon: '🎯', label: 'Avg Match Score', value: overall.avg_match_score != null ? `${overall.avg_match_score}%` : '—' },
    { icon: '🧭', label: 'Avg Route Overlap', value: overall.avg_route_overlap != null ? `${overall.avg_route_overlap}%` : '—' },
    { icon: '🚗', label: 'Shared Rides Booked', value: sharedRidesBooked ?? 0 },
  ];

  return (
    <div>
      <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(4, 1fr)', paddingBottom: 20 }}>
        {KPI.map((k) => (
          <div key={k.label} className="stat-card">
            <div className="stat-icon">{k.icon}</div>
            <div className="stat-value">{k.value}</div>
            <div className="stat-label">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="label">Performance by Model Version</div>
      {byModelVersion.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No matches computed yet.</p>}
      {byModelVersion.map((v) => (
        <div key={v.model_version} className="card" style={{ marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{v.model_version}</span>
            <span style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{v.count} matches</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginTop: 4 }}>Avg score: {v.avg_score}%</div>
        </div>
      ))}

      <div className="label" style={{ marginTop: 18 }}>Recent Matches</div>
      {recentMatches.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>None yet.</p>}
      {recentMatches.map((m) => (
        <div key={m.match_id} className="card" style={{ marginBottom: 6, padding: '10px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span>Ride #{m.ride_id_a} &harr; Ride #{m.ride_id_b}</span>
            <span style={{ fontWeight: 600 }}>{m.match_score}%</span>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 2 }}>
            {m.model_version} &middot; {new Date(m.created_at).toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}