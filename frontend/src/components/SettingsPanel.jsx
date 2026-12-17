// frontend/src/components/SettingsPanel.jsx
//
// Notification and privacy toggles - persisted for real via
// GET/PATCH /api/settings (see settingsService.js), not just
// localStorage, so they follow the account across devices.
//
// "Ride status updates", "Safety alerts", and "Offers & promotions"
// genuinely filter what appears in the notification bell (see
// NotificationBell.jsx) - those are real events created by the
// backend (ride status changes, SOS triggers, coupon redemptions).
//
// "Share live location during rides" gates whether the Share button
// on an active ride (passenger & driver dashboards) is available -
// see ShareRideButton.jsx. "Show my rating to others" gates whether
// YOUR rating is shown to whoever you're matched with on a ride -
// see CounterpartRating.jsx, checked server-side against your setting.
//
// Help & Support (FAQ, AI assistant link, email, and the Insurance/
// Terms policy links) is intentionally PASSENGER/DRIVER-only - none
// of it applies to an admin account, so the whole block is gated
// behind `!isAdmin` below, not just the FAQ questions.
//
// NOTE (flagged, not fixed here): the 4 ADMIN_NOTIFICATION_TOGGLES
// below (notifyNewDriverRegistration, notifyDocumentUploads,
// notifyVerificationRequests, notifyDocumentExpiry) aren't in the
// backend's settingsService COLUMN_MAP yet, so they currently toggle
// visually but don't persist or do anything server-side. Wiring
// those up is a separate backend task.

import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getSettings, updateSettings } from '../services/settingsService.js';
import HelpAndSupport from './HelpAndSupport.jsx';

const NOTIFICATION_TOGGLES = [
  { key: 'notifyRideUpdates', label: 'Ride status updates', hint: 'Driver assigned, arriving, started, completed' },
  { key: 'notifySafetyAlerts', label: 'Safety alerts', hint: 'Confirmation when you trigger an SOS' },
  { key: 'notifyPromotions', label: 'Offers & promotions', hint: 'Confirmation when a coupon is applied to a ride' },
];

const PRIVACY_TOGGLES = [
  { key: 'shareLiveLocation', label: 'Share live location during rides', hint: 'Lets you generate a link for emergency contacts to track an active ride' },
  { key: 'showRatingToOthers', label: 'Show my rating to others', hint: 'Visible to whoever you\'re matched with on a ride' },
];

// Admin Notifications (spec item #10) - lets an admin opt in/out of
// each category individually, same pattern as passenger/driver toggles.
const ADMIN_NOTIFICATION_TOGGLES = [
  { key: 'notifyNewDriverRegistration', label: 'New driver registrations', hint: 'A driver has registered and verified their email' },
  { key: 'notifyDocumentUploads', label: 'Document uploads', hint: 'A driver uploaded or re-uploaded a document' },
  { key: 'notifyVerificationRequests', label: 'Verification requests', hint: 'A driver has submitted documents and is requesting review' },
  { key: 'notifyDocumentExpiry', label: 'Expiring documents', hint: 'A driver document is expiring within 7 days' },
];

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => !disabled && onChange(!checked)}
      style={{
        width: 42, height: 24, borderRadius: 999, border: '1px solid var(--line)',
        background: checked ? 'var(--transit-mint)' : 'var(--navy-700)',
        position: 'relative', flexShrink: 0, padding: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        transition: 'background 0.15s',
      }}
    >
      <span style={{
        position: 'absolute', top: 2, left: checked ? 20 : 2,
        width: 18, height: 18, borderRadius: '50%', background: '#fff',
        transition: 'left 0.15s', boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
      }} />
    </button>
  );
}

export default function SettingsPanel() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function loadSettings() {
    setLoading(true);
    setError('');
    getSettings()
      .then(setSettings)
      .catch((err) => {
        // 429 = the backend's rate limiter rejected the request, which
        // is a different problem from "server is down" - say so, so
        // the message actually points at the right cause.
        setError(
          err?.response?.status === 429
            ? 'Too many requests right now - please wait a few seconds and retry.'
            : 'Could not load settings from the server.'
        );
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadSettings();
  }, [isAdmin]);

  async function update(key, value) {
    if (!settings) return;
    const prev = settings;
    setSettings({ ...settings, [key]: value }); // optimistic
    try {
      const saved = await updateSettings({ [key]: value });
      setSettings(saved);
    } catch {
      setSettings(prev); // revert on failure
      setError('Could not save that change - check your connection and try again.');
    }
  }

  if (loading) {
    return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading settings…</p>;
  }

  // The crash this guards against: if the settings fetch failed (for
  // example a 429 from the rate limiter), `loading` becomes false but
  // `settings` is still null - and the toggle lists below all read
  // settings[t.key], which throws "Cannot read properties of null" and
  // blanks the whole /profile page. Show the error with a retry button
  // instead of trying to render toggles that have no data behind them.
  if (!settings) {
    return (
      <div>
        <p className="error-text">{error || 'Could not load settings from the server.'}</p>
        <button
          type="button"
          className="btn-secondary"
          style={{ width: 'auto', padding: '8px 14px', fontSize: 12 }}
          onClick={loadSettings}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>Appearance</div>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</div>
        </div>
        <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '8px 14px', fontSize: 12 }} onClick={toggleTheme}>
          {theme === 'dark' ? '☀️ Switch to light' : '🌙 Switch to dark'}
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {isAdmin ? (
        <>
          <div className="label" style={{ marginBottom: 8 }}>Admin Notifications</div>
          {ADMIN_NOTIFICATION_TOGGLES.map((t) => (
            <div key={t.key} className="card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t.label}</div>
                <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{t.hint}</div>
              </div>
              <Toggle checked={!!settings[t.key]} onChange={(v) => update(t.key, v)} />
            </div>
          ))}
          <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 4 }}>
            Ride-based notification and privacy preferences aren't shown here since admin accounts don't take rides.
          </p>
        </>
      ) : (
        <>
          <div className="label" style={{ marginBottom: 8 }}>Notifications</div>
          {NOTIFICATION_TOGGLES.map((t) => (
            <div key={t.key} className="card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t.label}</div>
                <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{t.hint}</div>
              </div>
              <Toggle checked={!!settings[t.key]} onChange={(v) => update(t.key, v)} />
            </div>
          ))}

          <div className="label" style={{ marginTop: 18, marginBottom: 8 }}>Privacy</div>
          {PRIVACY_TOGGLES.map((t) => (
            <div key={t.key} className="card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12, opacity: t.notWired ? 0.75 : 1 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  {t.label}
                  {t.notWired && (
                    <span style={{
                      marginLeft: 8, fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em',
                      color: 'var(--signal-yellow)', border: '1px solid var(--signal-yellow)', borderRadius: 999, padding: '1px 6px',
                    }}>
                      Not built yet
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{t.hint}</div>
              </div>
              <Toggle checked={!!settings[t.key]} onChange={(v) => update(t.key, v)} />
            </div>
          ))}
        </>
      )}

      {!isAdmin && (
        <>
          <div className="label" style={{ marginTop: 18, marginBottom: 8 }}>Help &amp; Support</div>
          <HelpAndSupport />
        </>
      )}
    </div>
  );
}