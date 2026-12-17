// frontend/src/components/admin/UsersPanel.jsx
// 👥 Users -> Passengers / Drivers, matching the recommended admin
// menu. Lets the admin see every account and activate/deactivate it
// (separate from Driver Verification's suspend/reactivate, which only
// governs whether a driver can go online - this governs login itself).

import { useState, useEffect } from 'react';
import { listUsers, toggleUserActive, getUserCounts, inviteAdmin } from '../../services/adminService.js';

const ROLE_TABS = [
  { key: 'PASSENGER', label: 'Passengers', icon: '🧍' },
  { key: 'DRIVER', label: 'Drivers', icon: '🚗' },
  { key: 'ADMIN', label: 'Admins', icon: '🛡️' },
];

function InviteAdminForm({ onInvited }) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit() {
    setError('');
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
      setError('All fields are required.');
      return;
    }
    setSending(true);
    try {
      await inviteAdmin(fullName.trim(), email.trim(), phone.trim(), password);
      setFullName(''); setEmail(''); setPhone(''); setPassword('');
      setOpen(false);
      await onInvited();
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not create admin account.');
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="btn-primary" style={{ marginBottom: 12, width: 'auto', padding: '8px 14px', fontSize: 12 }} onClick={() => setOpen(true)}>
        + Invite new admin
      </button>
    );
  }

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="label" style={{ marginBottom: 8 }}>Create Admin Account</div>
      <input type="text" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ marginBottom: 8 }} />
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ marginBottom: 8 }} />
      <input type="tel" placeholder="Phone (10 digits)" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ marginBottom: 8 }} />
      <input type="password" placeholder="Temporary password (8+ chars)" value={password} onChange={(e) => setPassword(e.target.value)} style={{ marginBottom: 10 }} />
      {error && <p className="error-text" style={{ marginBottom: 8 }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={handleSubmit} disabled={sending}>
          {sending ? 'Creating...' : 'Create'}
        </button>
        <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setOpen(false)} disabled={sending}>
          Cancel
        </button>
      </div>
      <p style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 8 }}>
        Share this password with them directly and ask them to change it after first login - there's no forced reset flow yet.
      </p>
    </div>
  );
}

export default function UsersPanel() {
  const [role, setRole] = useState('PASSENGER');
  const [users, setUsers] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function loadCounts() {
    try {
      setCounts(await getUserCounts());
    } catch {
      setCounts(null);
    }
  }

  async function load() {
    setLoading(true);
    try {
      setUsers(await listUsers(role));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCounts(); }, []);
  useEffect(() => { load(); }, [role]);

  async function handleToggle(userId) {
    setActionLoading(true);
    try {
      await toggleUserActive(userId);
      await Promise.all([load(), loadCounts()]);
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div>
      <div className="admin-tab-row">
        {ROLE_TABS.map((t) => (
          <button
            key={t.key}
            className={`admin-tab ${role === t.key ? 'active' : ''}`}
            onClick={() => setRole(t.key)}
          >
            <span>{t.icon}</span>
            {t.label}{counts ? ` (${counts[t.key] ?? 0})` : ''}
          </button>
        ))}
      </div>

      {role === 'ADMIN' && <InviteAdminForm onInvited={async () => { await Promise.all([load(), loadCounts()]); }} />}

      {loading && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>}
      {!loading && users.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No users found.</p>}

      {!loading && users.map((u) => (
        <div key={u.user_id} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{u.full_name}</div>
              <div style={{ fontSize: 11.5, color: 'var(--paper-dim)' }}>{u.email} &middot; {u.phone}</div>
              <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 4 }}>
                Joined {new Date(u.created_at).toLocaleDateString()}
                {u.role === 'DRIVER' && u.driver_verification_status && (
                  <> &middot; Verification: <strong>{u.driver_verification_status}</strong></>
                )}
              </div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 600, color: u.is_active ? 'var(--transit-mint)' : '#E5484D' }}>
              {u.is_active ? 'ACTIVE' : 'DEACTIVATED'}
            </span>
          </div>
          <button
            className={u.is_active ? 'btn-secondary' : 'btn-primary'}
            style={{ marginTop: 10, fontSize: 11, padding: '6px 10px', width: 'auto' }}
            onClick={() => handleToggle(u.user_id)}
            disabled={actionLoading}
          >
            {u.is_active ? 'Deactivate account' : 'Reactivate account'}
          </button>
        </div>
      ))}
    </div>
  );
}