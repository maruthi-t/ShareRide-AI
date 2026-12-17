// frontend/src/services/localWalletService.js
//
// Payment methods aren't part of the current MySQL schema (no
// `payment_methods` table exists yet). Rather than inventing fake
// server data, they're persisted on-device (localStorage), scoped to
// the logged-in user's id. This is a stopgap for the UI - moving them
// server-side later just means swapping these functions for real API
// calls without touching the components that use them.
//
// Notification/privacy Settings, by contrast, ARE real backend data
// now - see services/settingsService.js and GET/PATCH /api/settings.

function keyFor(userId, bucket) {
  return `shareride:${bucket}:${userId || 'anon'}`;
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage unavailable (private mode, quota) - fail silently,
    // UI just won't persist across reloads.
  }
}

// ---- Payment methods ----

export function getPaymentMethods(userId) {
  return readJSON(keyFor(userId, 'payment_methods'), []);
}

export function addPaymentMethod(userId, method) {
  const methods = getPaymentMethods(userId);
  const withId = { ...method, id: `pm_${Date.now()}` };
  const updated = withId.isDefault
    ? [...methods.map((m) => ({ ...m, isDefault: false })), withId]
    : [...methods, withId];
  writeJSON(keyFor(userId, 'payment_methods'), updated);
  return updated;
}

export function removePaymentMethod(userId, methodId) {
  const updated = getPaymentMethods(userId).filter((m) => m.id !== methodId);
  writeJSON(keyFor(userId, 'payment_methods'), updated);
  return updated;
}

export function setDefaultPaymentMethod(userId, methodId) {
  const updated = getPaymentMethods(userId).map((m) => ({ ...m, isDefault: m.id === methodId }));
  writeJSON(keyFor(userId, 'payment_methods'), updated);
  return updated;
}

// Note: a driver's payout UPI ID is NOT stored separately - it's just
// whichever UPI entry they saved in Payment Methods (see
// getPaymentMethods above), read directly by the driver dashboard's
// post-ride QR screen.
