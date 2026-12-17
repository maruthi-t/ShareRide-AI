// frontend/src/components/admin/BroadcastPanel.jsx
// Sends a real notification row to every matching active user via
// POST /api/admin/broadcast - shows up in their actual notification
// bell, not a mockup.

import { useState } from 'react';
import { sendBroadcast } from '../../services/adminService.js';

const AUDIENCES = [
  { key: 'ALL', label: 'Everyone', icon: '📣' },
  { key: 'PASSENGER', label: 'Passengers only', icon: '🧍' },
  { key: 'DRIVER', label: 'Drivers only', icon: '🚗' },
];

export default function BroadcastPanel() {
  const [audience, setAudience] = useState('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function handleSend() {
    setError('');
    setResult(null);
    if (!title.trim() || !message.trim()) {
      setError('Title and message are both required.');
      return;
    }
    setSending(true);
    try {
      const res = await sendBroadcast(title, message, audience);
      setResult(res);
      setTitle('');
      setMessage('');
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not send broadcast.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="label" style={{ marginBottom: 8 }}>Audience</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          {AUDIENCES.map((a) => (
            <button
              key={a.key}
              type="button"
              className={audience === a.key ? 'btn-primary' : 'btn-secondary'}
              style={{ flex: 1, fontSize: 12, padding: '8px 6px' }}
              onClick={() => setAudience(a.key)}
            >
              {a.icon} {a.label}
            </button>
          ))}
        </div>

        <div className="label" style={{ marginBottom: 6 }}>Title</div>
        <input
          type="text"
          placeholder="e.g. Scheduled maintenance tonight"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ marginBottom: 12 }}
        />

        <div className="label" style={{ marginBottom: 6 }}>Message</div>
        <textarea
          placeholder="What do you want to tell them?"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          style={{ width: '100%', marginBottom: 12, resize: 'vertical' }}
        />

        {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}
        {result && (
          <p style={{ fontSize: 12, color: 'var(--transit-mint)', marginBottom: 10 }}>
            Sent to {result.recipients} user{result.recipients === 1 ? '' : 's'}.
          </p>
        )}

        <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={handleSend} disabled={sending}>
          {sending ? 'Sending...' : 'Send Broadcast'}
        </button>
      </div>
      <p style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
        This creates a real notification for every matching active account - it will appear in their notification bell immediately.
      </p>
    </div>
  );
}