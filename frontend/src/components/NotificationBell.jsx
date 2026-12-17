// frontend/src/components/NotificationBell.jsx
//
// Filters what's shown by the account's real Settings preferences
// (see SettingsPanel.jsx / backend user_settings table) - notification
// rows aren't deleted, just hidden here when their category is off.

import { useState, useEffect, useRef } from 'react';
import { listNotifications, markAsRead } from '../services/notificationService.js';
import { getSettings } from '../services/settingsService.js';

// Maps each real backend notification `type` to the Settings toggle
// that should gate it. Anything not listed (e.g. SYSTEM) always shows.
const TYPE_TO_SETTING = {
  MATCH_FOUND: 'notifyRideUpdates',
  DRIVER_ACCEPTED: 'notifyRideUpdates',
  DRIVER_ARRIVING: 'notifyRideUpdates',
  RIDE_STARTED: 'notifyRideUpdates',
  RIDE_COMPLETED: 'notifyRideUpdates',
  SCHEDULED_REMINDER: 'notifyRideUpdates',
  SAFETY_ALERT: 'notifySafetyAlerts',
  PROMOTION: 'notifyPromotions',
  SAVING_SUMMARY: 'notifyPromotions',
  // Admin Notifications (item #10)
  NEW_DRIVER_REGISTRATION: 'notifyNewDriverRegistration',
  DOCUMENT_UPLOADED: 'notifyDocumentUploads',
  DOCUMENT_REUPLOADED: 'notifyDocumentUploads',
  VERIFICATION_REQUESTED: 'notifyVerificationRequests',
  DOCUMENT_EXPIRING: 'notifyDocumentExpiry',
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [settings, setSettings] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Tracks which notification IDs we've already shown, so a fresh
  // page load doesn't pop up your ENTIRE notification history at once -
  // only notifications that arrive AFTER the first load ever toast.
  const seenIds = useRef(null); // null until the first load completes

  function pushToast(notif) {
    setToasts((prev) => [...prev, notif]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.notification_id !== notif.notification_id));
    }, 6000);
  }

  function dismissToast(id) {
    setToasts((prev) => prev.filter((t) => t.notification_id !== id));
  }

  async function load() {
    setLoading(true);
    try {
      const [notifs, prefs] = await Promise.all([listNotifications(), getSettings()]);

      if (seenIds.current === null) {
        // First load ever for this page session - just record what
        // already exists, don't toast any of it.
        seenIds.current = new Set(notifs.map((n) => n.notification_id));
      } else {
        const brandNew = notifs.filter((n) => !seenIds.current.has(n.notification_id));
        for (const n of brandNew) {
          seenIds.current.add(n.notification_id);
          const settingKey = TYPE_TO_SETTING[n.type];
          const isEnabled = !settingKey || !prefs || prefs[settingKey] !== false;
          if (isEnabled) pushToast(n);
        }
      }

      setNotifications(notifs);
      setSettings(prefs);
    } catch (err) {
      // Bell is non-critical - fail silently rather than blocking the page
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // poll every 30s
    return () => clearInterval(interval);
  }, []);

  const visibleNotifications = notifications.filter((n) => {
    const settingKey = TYPE_TO_SETTING[n.type];
    if (!settingKey || !settings) return true; // unmapped types (SYSTEM) always show
    return settings[settingKey] !== false;
  });

  const unreadCount = visibleNotifications.filter((n) => !n.is_read).length;

  async function handleMarkRead(id) {
    try {
      await markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.notification_id === id ? { ...n, is_read: 1 } : n)));
    } catch (err) {
      // non-fatal
    }
  }

  return (
    <>
      {/* Toast popups - fixed to the viewport so they show above
          whatever page is open, for any role (admin/driver/passenger),
          since NotificationBell is mounted in the shared SidebarLayout. */}
      <div style={{
        position: 'fixed', top: 16, right: 16, zIndex: 999,
        display: 'flex', flexDirection: 'column', gap: 8, width: 300, pointerEvents: 'none',
      }}>
        {toasts.map((t) => (
          <div
            key={t.notification_id}
            style={{
              pointerEvents: 'auto',
              background: 'var(--navy-800)', border: '1px solid var(--signal-yellow)', borderRadius: 12,
              padding: '12px 14px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
              animation: 'toast-slide-in 0.25s ease-out',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>🔔 {t.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--paper-dim)', marginTop: 3 }}>{t.message}</div>
              </div>
              <button
                onClick={() => dismissToast(t.notification_id)}
                aria-label="Dismiss"
                style={{ width: 'auto', padding: '2px 6px', fontSize: 12, background: 'none', border: 'none', color: 'var(--paper-dim)' }}
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        style={{
          width: 'auto', padding: '6px 8px', fontSize: 16,
          background: 'var(--navy-800)', border: '1px solid var(--line)', borderRadius: 8, position: 'relative',
        }}
      >
        🔔
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute', top: -4, right: -4,
            background: '#E5484D', color: 'white', fontSize: 9, fontWeight: 700,
            borderRadius: '50%', width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, marginTop: 6, zIndex: 50,
          width: 280, maxHeight: 320, overflowY: 'auto',
          background: 'var(--navy-800)', border: '1px solid var(--line)', borderRadius: 12,
          boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
        }}>
          {loading && <p style={{ fontSize: 12, color: 'var(--paper-dim)', padding: 12 }}>Loading...</p>}
          {!loading && visibleNotifications.length === 0 && (
            <p style={{ fontSize: 12, color: 'var(--paper-dim)', padding: 12 }}>No notifications.</p>
          )}
          {visibleNotifications.map((n) => (
            <div
              key={n.notification_id}
              onClick={() => !n.is_read && handleMarkRead(n.notification_id)}
              style={{
                padding: 10, borderBottom: '1px solid var(--line)', cursor: n.is_read ? 'default' : 'pointer',
                background: n.is_read ? 'transparent' : 'rgba(255,201,60,0.06)',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600 }}>{n.title}</div>
              <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 2 }}>{n.message}</div>
              <div style={{ fontSize: 10, color: 'var(--paper-dim)', marginTop: 4 }}>
                {new Date(n.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </>
  );
}