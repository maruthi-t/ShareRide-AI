// frontend/src/pages/Safety.jsx
// Wired to backend Step 15. Accessible to both roles since SOS isn't
// role-restricted server-side - a driver can trigger it too.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import BackButton from '../components/BackButton.jsx';
import { addEmergencyContact, listEmergencyContacts, deleteEmergencyContact, triggerSOS } from '../services/safetyService.js';

export default function Safety() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [relationship, setRelationship] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [showConfirm, setShowConfirm] = useState(false);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosResult, setSosResult] = useState(null); // { type: 'success'|'error', text }

  const termsPath = user?.role === 'DRIVER' ? '/terms/driver' : '/terms/passenger';

  async function load() {
    setLoading(true);
    try {
      setContacts(await listEmergencyContacts());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addEmergencyContact({ contactName: name, contactPhone: phone, contactEmail: email || undefined, relationship });
      setName(''); setPhone(''); setEmail(''); setRelationship('');
      setShowForm(false);
      await load();
    } catch (err) {
      setSosResult(null);
      alert(err.response?.data?.error || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm('Remove this emergency contact?')) return;
    setDeletingId(id);
    try {
      await deleteEmergencyContact(id);
      await load();
    } finally {
      setDeletingId(null);
    }
  }

  function runSOS() {
    setShowConfirm(false);
    setSosLoading(true);
    setSosResult(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const result = await triggerSOS(null, pos.coords.latitude, pos.coords.longitude);
          setSosResult({
            type: 'success',
            text: `SOS sent with your live location. ${result.emergencyContactsNotified} of ${result.totalEmergencyContacts} emergency contact(s) notified by email.`,
          });
        } catch (err) {
          setSosResult({ type: 'error', text: err.response?.data?.error || 'Failed to send SOS. Please try again or call local emergency services directly.' });
        } finally {
          setSosLoading(false);
        }
      },
      async () => {
        try {
          const result = await triggerSOS(null, null, null);
          setSosResult({
            type: 'success',
            text: `SOS sent (location unavailable — enable location access for a more precise alert). ${result.emergencyContactsNotified} contact(s) notified.`,
          });
        } catch (err) {
          setSosResult({ type: 'error', text: err.response?.data?.error || 'Failed to send SOS. Please try again or call local emergency services directly.' });
        } finally {
          setSosLoading(false);
        }
      }
    );
  }

  return (
    <div className="app-shell">
      <BackButton fallback="/" />

      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 4 }}>Safety Centre</h1>
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>
          Emergency alerts, trusted contacts, and how we handle incidents.
        </p>
      </div>

      <div className="sos-panel">
        <div className="sos-panel-header">
          <span className="badge-dot" />
          <span className="sos-panel-title">Emergency SOS</span>
        </div>
        <p className="sos-panel-copy">
          One tap alerts every emergency contact on your account by email with your live
          location. This does <strong>not</strong> contact police or ambulance services —
          for a real emergency, call local emergency services yourself first.
        </p>

        <div className="sos-steps">
          <div className="sos-step"><strong>1. You tap SOS</strong>We ask for your device location.</div>
          <div className="sos-step"><strong>2. We notify contacts</strong>Every saved contact gets an email with your location and timestamp.</div>
          <div className="sos-step"><strong>3. You stay in control</strong>You can still call emergency services or your contacts directly at any time.</div>
        </div>

        <button
          className="sos-button"
          onClick={() => setShowConfirm(true)}
          disabled={sosLoading}
        >
          <span className="sos-ring" />
          {sosLoading ? 'Sending SOS…' : 'Send SOS Alert'}
        </button>

        {sosResult && (
          <div className={`sos-result ${sosResult.type}`}>{sosResult.text}</div>
        )}
      </div>

      {showConfirm && (
        <div className="sos-modal-backdrop" onClick={() => setShowConfirm(false)}>
          <div className="sos-modal" onClick={(e) => e.stopPropagation()}>
            <h3>🆘 Send Emergency SOS?</h3>
            <p>
              This will immediately email your registered emergency contacts with your
              current location. Only continue if you need help right now.
            </p>
            <div className="sos-modal-actions">
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
              <button
                className="sos-button"
                style={{ flex: 1, padding: '12px' }}
                onClick={runSOS}
              >
                Yes, Send SOS
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="label" style={{ marginBottom: 0 }}>Emergency Contacts</div>
        <button className="btn-secondary" style={{ width: 'auto', padding: '6px 10px', fontSize: 11 }} onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ Add Contact'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="card" style={{ marginBottom: 16 }}>
          <div className="field-group">
            <label className="label">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="label">Phone</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="label">Email (needed to receive SOS alerts)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field-group">
            <label className="label">Relationship</label>
            <input type="text" value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="e.g. Mother, Friend" />
          </div>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? t('common.loading') : 'Save Contact'}
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
      ) : contacts.length === 0 ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>
            No emergency contacts yet. Add at least one so SOS alerts have somewhere to go.
          </p>
        </div>
      ) : (
        <div style={{ marginBottom: 20 }}>
          {contacts.map((c) => (
            <div key={c.contact_id} className="card" style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{c.contact_name}</div>
                  <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{c.contact_phone}</div>
                  {c.contact_email && <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{c.contact_email}</div>}
                  {c.relationship && <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{c.relationship}</div>}
                </div>
                <button
                  onClick={() => handleDelete(c.contact_id)}
                  disabled={deletingId === c.contact_id}
                  style={{ background: 'transparent', color: '#E5484D', fontSize: 11, width: 'auto', padding: 4, border: 'none' }}
                >
                  {deletingId === c.contact_id ? 'Removing…' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 2 }}>Insurance &amp; policy details</div>
          <div style={{ fontSize: 11.5, color: 'var(--paper-dim)' }}>Coverage status, claims process, and required documents.</div>
        </div>
        <Link to="/insurance-safety" className="btn-secondary" style={{ width: 'auto', padding: '8px 14px', fontSize: 12 }}>
          View
        </Link>
      </div>

      <p style={{ fontSize: 11, color: 'var(--paper-dim)', textAlign: 'center', marginTop: 16 }}>
        By using ShareRide-AI you agree to our <Link to={termsPath} style={{ color: 'var(--transit-mint)' }}>Terms &amp; Conditions</Link>.
      </p>
    </div>
  );
}
