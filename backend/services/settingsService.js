// backend/services/settingsService.js
//
// Real, per-account settings (see database/migrations/003_add_user_settings.sql).
// One row per user, lazily created on first read with everything on by
// default. Column names use snake_case in MySQL, mapped to camelCase
// for the API response.

const { pool } = require('../config/db');

const DEFAULTS = {
  notifyRideUpdates: true,
  notifySafetyAlerts: true,
  notifyPromotions: true,
  shareLiveLocation: true,
  showRatingToOthers: true,
  // Admin Notification preferences (item #10) - meaningless for
  // passenger/driver accounts, but harmless to default on for
  // everyone since NotificationBell only checks the flag relevant to
  // notification types that account will ever actually receive.
  notifyNewDriverRegistration: true,
  notifyDocumentUploads: true,
  notifyVerificationRequests: true,
  notifyDocumentExpiry: true,
};

function toApiShape(row) {
  return {
    notifyRideUpdates: !!row.notify_ride_updates,
    notifySafetyAlerts: !!row.notify_safety_alerts,
    notifyPromotions: !!row.notify_promotions,
    shareLiveLocation: !!row.share_live_location,
    showRatingToOthers: !!row.show_rating_to_others,
    notifyNewDriverRegistration: !!row.notify_new_driver_registration,
    notifyDocumentUploads: !!row.notify_document_uploads,
    notifyVerificationRequests: !!row.notify_verification_requests,
    notifyDocumentExpiry: !!row.notify_document_expiry,
  };
}

async function getSettings(userId) {
  const [[row]] = await pool.query('SELECT * FROM user_settings WHERE user_id = ?', [userId]);
  if (row) return toApiShape(row);

  // First time this user has ever loaded Settings - create their row
  // with defaults so future updates have something to UPDATE against.
  await pool.query(
    `INSERT INTO user_settings
       (user_id, notify_ride_updates, notify_safety_alerts, notify_promotions, share_live_location, show_rating_to_others,
        notify_new_driver_registration, notify_document_uploads, notify_verification_requests, notify_document_expiry)
     VALUES (?, 1, 1, 1, 1, 1, 1, 1, 1, 1)
     ON DUPLICATE KEY UPDATE user_id = user_id`,
    [userId]
  );
  return { ...DEFAULTS };
}

const COLUMN_MAP = {
  notifyRideUpdates: 'notify_ride_updates',
  notifySafetyAlerts: 'notify_safety_alerts',
  notifyPromotions: 'notify_promotions',
  shareLiveLocation: 'share_live_location',
  showRatingToOthers: 'show_rating_to_others',
  notifyNewDriverRegistration: 'notify_new_driver_registration',
  notifyDocumentUploads: 'notify_document_uploads',
  notifyVerificationRequests: 'notify_verification_requests',
  notifyDocumentExpiry: 'notify_document_expiry',
};

async function updateSettings(userId, partialSettings) {
  await getSettings(userId); // ensures a row exists before UPDATE

  const setClauses = [];
  const values = [];
  for (const [key, column] of Object.entries(COLUMN_MAP)) {
    if (Object.prototype.hasOwnProperty.call(partialSettings, key)) {
      setClauses.push(`${column} = ?`);
      values.push(partialSettings[key] ? 1 : 0);
    }
  }
  if (setClauses.length > 0) {
    values.push(userId);
    await pool.query(`UPDATE user_settings SET ${setClauses.join(', ')} WHERE user_id = ?`, values);
  }
  return getSettings(userId);
}

module.exports = { getSettings, updateSettings };