// frontend/src/components/admin/ComplaintsPanel.jsx

import { useState, useEffect } from 'react';
import { listComplaints, updateComplaint } from '../../services/adminService.js';

const STATUS_OPTIONS = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];

export default function ComplaintsPanel() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setComplaints(await listComplaints());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleUpdate(complaintId, status) {
    setActionLoading(true);
    try {
      await updateComplaint(complaintId, status);
      await load();
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>;
  if (complaints.length === 0) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No complaints filed.</p>;

  return (
    <div>
      {complaints.map((c) => (
        <div key={c.complaint_id} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{c.category}</span>
            <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{c.full_name}</span>
          </div>
          <p style={{ fontSize: 13, marginBottom: 8 }}>{c.description}</p>
          <select
            value={c.status}
            onChange={(e) => handleUpdate(c.complaint_id, e.target.value)}
            disabled={actionLoading}
            style={{ fontSize: 12, padding: '6px 8px' }}
          >
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}