// frontend/src/components/admin/AnomalyPanel.jsx
// Lets admin manually trigger a real Isolation Forest scan (Step 11)
// and review any flagged users - never auto-bans, admin decides.

import { useState, useEffect } from 'react';
import { runAnomalyScan, listAnomalyAlerts, reviewAnomalyAlert } from '../../services/adminService.js';

export default function AnomalyPanel() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setAlerts(await listAnomalyAlerts());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleScan() {
    setScanning(true);
    setScanMessage('');
    try {
      const result = await runAnomalyScan();
      setScanMessage(result.message || `Scan complete. ${result.alertsSaved || 0} new alert(s) flagged.`);
      await load();
    } catch (err) {
      setScanMessage(err.response?.data?.error || 'Scan failed');
    } finally {
      setScanning(false);
    }
  }

  async function handleReview(alertId, status) {
    setActionLoading(true);
    try {
      await reviewAnomalyAlert(alertId, status);
      await load();
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div>
      <button className="btn-primary" style={{ marginBottom: 12 }} onClick={handleScan} disabled={scanning}>
        {scanning ? 'Scanning...' : 'Run Anomaly Scan'}
      </button>
      {scanMessage && <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 12 }}>{scanMessage}</p>}

      {loading ? (
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>
      ) : alerts.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No anomaly alerts on record.</p>
      ) : (
        alerts.map((a) => (
          <div key={a.alert_id} className="card" style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{a.full_name} ({a.role})</div>
            <div style={{ fontSize: 11, color: 'var(--paper-dim)', margin: '4px 0' }}>
              {a.alert_type} &middot; {a.result} &middot; {a.status}
            </div>
            {a.status === 'PENDING_REVIEW' && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                  onClick={() => handleReview(a.alert_id, 'DISMISSED')}
                  disabled={actionLoading}
                >
                  Dismiss
                </button>
                <button
                  className="btn-primary"
                  style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                  onClick={() => handleReview(a.alert_id, 'REVIEWED')}
                  disabled={actionLoading}
                >
                  Mark Reviewed
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}