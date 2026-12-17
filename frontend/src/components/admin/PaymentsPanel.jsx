// frontend/src/components/admin/PaymentsPanel.jsx
// 💰 Payments & Transactions, matching the recommended admin menu.
// Real data from the payments table, including your Razorpay gateway
// fields (gateway_order_id / gateway_payment_id from migration 008).

import { useState, useEffect } from 'react';
import { listPayments } from '../../services/adminService.js';

const TABS = [
  { key: 'ALL', label: 'All', icon: '📄' },
  { key: 'SUCCESS', label: 'Success', icon: '✅' },
  { key: 'PENDING', label: 'Pending', icon: '🟡' },
  { key: 'FAILED', label: 'Failed', icon: '❌' },
  { key: 'REFUNDED', label: 'Refunded', icon: '↩️' },
];

const STATUS_COLOR = {
  SUCCESS: 'var(--transit-mint)',
  PENDING: 'var(--signal-yellow)',
  FAILED: '#E5484D',
  REFUNDED: 'var(--paper-dim)',
};

export default function PaymentsPanel() {
  const [tab, setTab] = useState('ALL');
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    listPayments(tab).then(setPayments).finally(() => setLoading(false));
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
      {!loading && payments.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No transactions in this category.</p>}

      {!loading && payments.map((p) => (
        <div key={p.payment_id} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>₹{p.amount}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: STATUS_COLOR[p.status] || 'var(--paper-dim)' }}>{p.status}</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>
            {p.passenger_name} &middot; Ride #{p.ride_id} &middot; {p.payment_method}
          </div>
          {p.gateway_payment_id && (
            <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 4 }}>
              Razorpay: {p.gateway_payment_id}
            </div>
          )}
          {p.failed_attempts > 0 && (
            <div style={{ fontSize: 11, color: '#E5484D', marginTop: 4 }}>
              {p.failed_attempts} failed attempt{p.failed_attempts > 1 ? 's' : ''}
            </div>
          )}
          <div style={{ fontSize: 10.5, color: 'var(--paper-dim)', marginTop: 6 }}>
            {new Date(p.created_at).toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}