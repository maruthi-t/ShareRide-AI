// frontend/src/services/adminService.js
// Wraps every /api/admin/* endpoint built across backend Steps 11, 14, 15, 17.

import api from './api.js';

// ---- Driver verification (Step 14) ----

// status: 'PENDING_REVIEW' (default: PENDING + UNDER_REVIEW combined),
// 'VERIFIED', 'REJECTED', 'SUSPENDED', or 'ALL'. Powers every tab in
// the Driver Verification section, not just the review queue.
export async function listDrivers(status) {
  const res = await api.get('/admin/drivers/pending', { params: status ? { status } : {} });
  return res.data.drivers;
}
// Back-compat alias for the original "awaiting review" queue.
export const listPendingDrivers = () => listDrivers();

export async function getVerificationSummary() {
  const res = await api.get('/admin/drivers/summary');
  return res.data.summary; // { total, pending, underReview, verified, rejected, suspended }
}

export async function getDriverDetails(driverId) {
  const res = await api.get(`/admin/drivers/${driverId}`);
  return res.data; // { driver, documents, vehicles }
}

export async function reviewDocument(documentId, status) {
  const res = await api.patch(`/admin/drivers/documents/${documentId}/review`, { status });
  return res.data;
}

export async function updateDriverVerification(driverId, status, reason) {
  const res = await api.patch(`/admin/drivers/${driverId}/verification`, { status, reason });
  return res.data;
}

export async function suspendDriver(driverId, reason) {
  const res = await api.patch(`/admin/drivers/${driverId}/suspend`, { reason });
  return res.data;
}

export async function reactivateDriver(driverId) {
  const res = await api.patch(`/admin/drivers/${driverId}/reactivate`);
  return res.data;
}

export async function reviewVehicle(vehicleId, status, reason) {
  const res = await api.patch(`/admin/vehicles/${vehicleId}/review`, { status, reason });
  return res.data;
}

// ---- SOS alerts (Step 15) ----
export async function listSOSAlerts() {
  const res = await api.get('/admin/safety/sos-alerts');
  return res.data.alerts;
}

export async function updateSOSAlert(sosId, status) {
  const res = await api.patch(`/admin/safety/sos-alerts/${sosId}`, { status });
  return res.data;
}

// ---- Complaints (Step 17) ----
export async function listComplaints() {
  const res = await api.get('/admin/complaints');
  return res.data.complaints;
}

export async function updateComplaint(complaintId, status) {
  const res = await api.patch(`/admin/complaints/${complaintId}`, { status });
  return res.data;
}

// ---- Anomaly detection (Step 11) ----
export async function runAnomalyScan() {
  const res = await api.post('/admin/anomaly/scan');
  return res.data;
}

export async function listAnomalyAlerts() {
  const res = await api.get('/admin/anomaly/alerts');
  return res.data.alerts;
}

export async function reviewAnomalyAlert(alertId, status) {
  const res = await api.patch(`/admin/anomaly/alerts/${alertId}/review`, { status });
  return res.data;
}

// ---- Document expiry monitoring (real, uses driver_documents.expiry_date) ----
export async function listExpiringDocuments() {
  const res = await api.get('/admin/documents/expiring');
  return res.data.documents;
}
// ---- Users (Passengers & Drivers) ----
export async function getUserCounts() {
  const res = await api.get('/admin/users/summary');
  return res.data.counts; // { PASSENGER, DRIVER, ADMIN }
}

export async function listUsers(role) {
  const res = await api.get('/admin/users', { params: role ? { role } : {} });
  return res.data.users;
}

export async function toggleUserActive(userId) {
  const res = await api.patch(`/admin/users/${userId}/toggle-active`);
  return res.data;
}

// ---- Rides ----
export async function listRides(status) {
  const res = await api.get('/admin/rides', { params: status ? { status } : {} });
  return res.data.rides;
}

// ---- AI Matching stats ----
export async function getMatchingStats() {
  const res = await api.get('/admin/matching-stats');
  return res.data;
}

// ---- Payments & Transactions ----
export async function listPayments(status) {
  const res = await api.get('/admin/payments', { params: status ? { status } : {} });
  return res.data.payments;
}

// ---- Analytics / Reports ----
export async function getAnalyticsOverview() {
  const res = await api.get('/admin/analytics/overview');
  return res.data;
}

// ---- Admin Notifications: manual expiring-document scan ----
export async function scanExpiringDocuments() {
  const res = await api.post('/admin/documents/scan-expiring');
  return res.data; // { message, notified }
}

// ---- Admin Activity Log ----
export async function getActivityLog() {
  const res = await api.get('/admin/activity-log');
  return res.data.log;
}

// ---- Broadcast announcement ----
export async function sendBroadcast(title, message, audience) {
  const res = await api.post('/admin/broadcast', { title, message, audience });
  return res.data; // { message, recipients }
}

// ---- Manage other admins ----
export async function inviteAdmin(fullName, email, phone, password) {
  const res = await api.post('/admin/users/invite-admin', { fullName, email, phone, password });
  return res.data; // { message, userId, email }
}