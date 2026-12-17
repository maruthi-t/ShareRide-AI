// frontend/src/pages/ReportIssue.jsx
// Wired to backend Step 17 - leaving category blank lets Groq classify
// the complaint automatically (real AI, not a dropdown default fake-out).
//
// Categories are role-aware: a passenger reports on "Driver Behaviour",
// a driver reports on "Passenger Behaviour" - each only sees the
// option that actually applies to them.

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import BackButton from '../components/BackButton.jsx';
import { fileComplaint, getMyComplaints } from '../services/complaintService.js';

const BASE_CATEGORIES = [
  { value: '', label: 'Let AI classify automatically', icon: '✨' },
  { value: 'SAFETY', label: 'Safety', icon: '🛟' },
  { value: 'FARE', label: 'Fare', icon: '💰' },
  { value: 'APP_ISSUE', label: 'App Issue', icon: '🐞' },
  { value: 'OTHER', label: 'Other', icon: '📝' },
];

const BEHAVIOUR_CATEGORY_BY_ROLE = {
  PASSENGER: { value: 'DRIVER_BEHAVIOR', label: 'Driver Behaviour', icon: '🚗' },
  DRIVER: { value: 'PASSENGER_BEHAVIOR', label: 'Passenger Behaviour', icon: '🧍' },
};

const STATUS_STYLE = {
  OPEN: { color: 'var(--signal-yellow)', label: 'Open' },
  IN_PROGRESS: { color: 'var(--transit-mint)', label: 'In Progress' },
  RESOLVED: { color: 'var(--paper-dim)', label: 'Resolved' },
};

const CATEGORY_ICON = {
  SAFETY: '🛟', FARE: '💰', DRIVER_BEHAVIOR: '🚗', PASSENGER_BEHAVIOR: '🧍',
  APP_ISSUE: '🐞', OTHER: '📝',
};

function categoryLabel(value) {
  const map = {
    SAFETY: 'Safety', FARE: 'Fare', DRIVER_BEHAVIOR: 'Driver Behaviour',
    PASSENGER_BEHAVIOR: 'Passenger Behaviour', APP_ISSUE: 'App Issue', OTHER: 'Other',
  };
  return map[value] || value;
}

export default function ReportIssue() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const behaviourCategory = BEHAVIOUR_CATEGORY_BY_ROLE[user?.role];
  const categories = behaviourCategory
    ? [...BASE_CATEGORIES.slice(0, 2), behaviourCategory, ...BASE_CATEGORIES.slice(2)]
    : BASE_CATEGORIES;

  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [myComplaints, setMyComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setMyComplaints(await getMyComplaints());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const result = await fileComplaint(description, undefined, category || undefined);
      setMessage(`Report filed successfully — classified as ${categoryLabel(result.category)}.`);
      setDescription('');
      setCategory('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  const openCount = myComplaints.filter((c) => c.status !== 'RESOLVED').length;

  return (
    <div className="app-shell">
      <BackButton fallback="/" />

      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 4 }}>Report an Issue</h1>
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>
          Tell us what happened. We'll route it to the right team automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card" style={{ marginBottom: 24 }}>
        <div className="field-group">
          <label className="label">What happened?</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={5}
            rows={4}
            style={{ width: '100%', resize: 'vertical' }}
            placeholder="Describe the issue in as much detail as you can..."
          />
        </div>

        <div className="field-group">
          <label className="label">Category</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
            {categories.map((c) => (
              <button
                type="button"
                key={c.value}
                onClick={() => setCategory(c.value)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '10px 12px', borderRadius: 10, fontSize: 12.5, textAlign: 'left',
                  border: `1px solid ${category === c.value ? 'var(--signal-yellow)' : 'var(--line)'}`,
                  background: category === c.value ? 'rgba(255, 201, 60, 0.08)' : 'transparent',
                  color: 'var(--paper)', cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 15 }}>{c.icon}</span>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}
        {message && <p style={{ color: 'var(--transit-mint)', fontSize: 13, marginBottom: 8 }}>{message}</p>}

        <button type="submit" className="btn-primary" disabled={submitting || description.trim().length < 5}>
          {submitting ? t('common.loading') : 'Submit Report'}
        </button>
      </form>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <div className="label" style={{ marginBottom: 0 }}>Your Past Reports</div>
        {myComplaints.length > 0 && (
          <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
            {openCount} open &middot; {myComplaints.length} total
          </span>
        )}
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
      ) : myComplaints.length === 0 ? (
        <div className="card">
          <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No reports filed yet.</p>
        </div>
      ) : (
        myComplaints.map((c) => {
          const status = STATUS_STYLE[c.status] || { color: 'var(--paper-dim)', label: c.status };
          return (
            <div key={c.complaint_id} className="card" style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--signal-yellow)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{CATEGORY_ICON[c.category] || '📝'}</span>
                  {categoryLabel(c.category)}
                </span>
                <span style={{
                  fontSize: 10.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
                  color: status.color, border: `1px solid ${status.color}`, borderRadius: 999, padding: '2px 8px',
                }}>
                  {status.label}
                </span>
              </div>
              <p style={{ fontSize: 13, lineHeight: 1.5 }}>{c.description}</p>
              {c.created_at && (
                <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 6 }}>
                  Filed {new Date(c.created_at).toLocaleDateString()}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
