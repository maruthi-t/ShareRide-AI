// frontend/src/components/admin/SOSAlertsPanel.jsx

import { useState, useEffect } from 'react';
import { listSOSAlerts, updateSOSAlert } from '../../services/adminService.js';

export default function SOSAlertsPanel() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setAlerts(await listSOSAlerts());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleUpdate(sosId, status) {
    setActionLoading(true);
    try {
      await updateSOSAlert(sosId, status);
      await load();
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>;
  if (alerts.length === 0) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No SOS alerts.</p>;

  return (
    <div>
      {alerts.map((a) => (
        <div
          key={a.sos_id}
          className="card"
          style={{ marginBottom: 10, borderColor: a.status === 'OPEN' ? '#E5484D' : 'var(--line)' }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>{a.full_name} ({a.phone})</div>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)', margin: '4px 0' }}>
            {a.latitude && a.longitude ? `Location: ${a.latitude}, ${a.longitude}` : 'No location recorded'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginBottom: 8 }}>
            {new Date(a.created_at).toLocaleString()} &middot; Status: {a.status}
          </div>
          {a.status !== 'RESOLVED' && (
            <div style={{ display: 'flex', gap: 8 }}>
              {a.status === 'OPEN' && (
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                  onClick={() => handleUpdate(a.sos_id, 'ACKNOWLEDGED')}
                  disabled={actionLoading}
                >
                  Acknowledge
                </button>
              )}
              <button
                className="btn-primary"
                style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                onClick={() => handleUpdate(a.sos_id, 'RESOLVED')}
                disabled={actionLoading}
              >
                Mark Resolved
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}