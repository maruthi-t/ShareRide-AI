// frontend/src/components/admin/ActivityLogPanel.jsx
// Audit trail: who did what and when. Real rows from
// admin_activity_log (migration 013), written by every write action
// in adminController.js.

import { useState, useEffect } from 'react';
import { getActivityLog } from '../../services/adminService.js';

const ACTION_LABELS = {
  DOCUMENT_APPROVED: { icon: '✅', text: 'approved a document' },
  DOCUMENT_REJECTED: { icon: '❌', text: 'rejected a document' },
  DRIVER_VERIFIED: { icon: '🟢', text: 'verified a driver' },
  DRIVER_REJECTED: { icon: '🔴', text: 'rejected a driver' },
  DRIVER_SUSPENDED: { icon: '⚫', text: 'suspended a driver' },
  DRIVER_REACTIVATED: { icon: '🟢', text: 'reactivated a driver' },
  VEHICLE_VERIFIED: { icon: '🚗', text: 'verified a vehicle' },
  VEHICLE_REJECTED: { icon: '🚗', text: 'rejected a vehicle' },
  USER_ACTIVATED: { icon: '👤', text: 'reactivated a user account' },
  USER_DEACTIVATED: { icon: '👤', text: 'deactivated a user account' },
  SOS_ACKNOWLEDGED: { icon: '🆘', text: 'acknowledged an SOS alert' },
  SOS_RESOLVED: { icon: '🆘', text: 'resolved an SOS alert' },
  COMPLAINT_IN_PROGRESS: { icon: '📋', text: 'marked a complaint in progress' },
  COMPLAINT_RESOLVED: { icon: '📋', text: 'resolved a complaint' },
  BROADCAST_SENT: { icon: '📢', text: 'sent a broadcast' },
  ANOMALY_REVIEWED: { icon: '🛰️', text: 'reviewed a fraud alert' },
  ANOMALY_DISMISSED: { icon: '🛰️', text: 'dismissed a fraud alert' },
  ADMIN_INVITED: { icon: '🛡️', text: 'created a new admin account' },
  AUTO_ZONE_ALERT: { icon: '📍', text: 'auto-broadcast a high-cancellation zone alert' },
};

export default function ActivityLogPanel() {
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getActivityLog().then(setLog).finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>;
  if (log.length === 0) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No admin actions recorded yet.</p>;

  return (
    <div>
      {log.map((entry) => {
        const meta = ACTION_LABELS[entry.action_type] || { icon: '⚙️', text: entry.action_type.replaceAll('_', ' ').toLowerCase() };
        return (
          <div key={entry.log_id} className="card" style={{ marginBottom: 8, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ fontSize: 16 }}>{meta.icon}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13 }}>
                <strong>{entry.adminName}</strong> {meta.text}
                {entry.target_id != null && <span style={{ color: 'var(--paper-dim)' }}> (#{entry.target_id})</span>}
              </div>
              {entry.details && <div style={{ fontSize: 11.5, color: 'var(--paper-dim)', marginTop: 3 }}>{entry.details}</div>}
              <div style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 3 }}>{new Date(entry.created_at).toLocaleString()}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}