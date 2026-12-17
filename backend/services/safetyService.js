// backend/services/safetyService.js
//
// IMPORTANT: this system supplements safety, it does not replace real
// emergency services. Every SOS response includes that disclaimer.

const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const emailService = require('./emailService');
const notificationService = require('./notificationService');
require('dotenv').config();

function notFound(msg) { const e = new Error(msg); e.status = 404; return e; }
function badRequest(msg) { const e = new Error(msg); e.status = 400; return e; }

// ==================== Emergency Contacts ====================

async function addEmergencyContact(userId, { contactName, contactPhone, contactEmail, relationship }) {
  const [result] = await pool.query(
    `INSERT INTO emergency_contacts (user_id, contact_name, contact_phone, contact_email, relationship)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, contactName, contactPhone, contactEmail || null, relationship || null]
  );
  return { contactId: result.insertId };
}

async function listEmergencyContacts(userId) {
  const [rows] = await pool.query(
    `SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

async function deleteEmergencyContact(contactId, userId) {
  const [result] = await pool.query(
    `DELETE FROM emergency_contacts WHERE contact_id = ? AND user_id = ?`,
    [contactId, userId]
  );
  if (result.affectedRows === 0) throw notFound('Emergency contact not found');
}

// ==================== SOS ====================

async function triggerSOS(userId, { rideId, latitude, longitude }) {
  const [result] = await pool.query(
    `INSERT INTO sos_alerts (ride_id, triggered_by_user_id, latitude, longitude, status)
     VALUES (?, ?, ?, ?, 'OPEN')`,
    [rideId || null, userId, latitude || null, longitude || null]
  );
  const sosId = result.insertId;

  const [[user]] = await pool.query('SELECT full_name FROM app_users WHERE user_id = ?', [userId]);
  const contacts = await listEmergencyContacts(userId);
  const emailableContacts = contacts.filter((c) => c.contact_email);

  let notifiedCount = 0;
  for (const contact of emailableContacts) {
    try {
      await emailService.sendSOSAlertEmail(contact.contact_email, user.full_name, latitude, longitude, rideId);
      notifiedCount++;
    } catch (err) {
      // One failed email shouldn't fail the whole SOS trigger - log and continue
      console.error(`Failed to email emergency contact ${contact.contact_email}:`, err.message);
    }
  }

  // In-app confirmation for the person who triggered it (filtered on
  // the frontend by their own "Safety alerts" setting) - this is the
  // real event the "Safety alerts" toggle in Settings now gates.
  await notificationService.createNotification(
    userId, 'SAFETY_ALERT', 'SOS alert sent',
    notifiedCount > 0
      ? `Your SOS was recorded and ${notifiedCount} of ${contacts.length} emergency contact(s) were emailed.`
      : 'Your SOS was recorded. Add emergency contacts in Safety settings so they can be alerted next time.'
  );

  return {
    sosId,
    message: 'SOS alert recorded. This system does not replace calling local emergency services directly.',
    emergencyContactsNotified: notifiedCount,
    totalEmergencyContacts: contacts.length,
  };
}

// ==================== Ride safety info (in-app display) ====================

async function getRideSafetyInfo(rideId) {
  const [[ride]] = await pool.query(
    `SELECT r.ride_id, r.status,
            pl.formatted_address AS pickupAddress, dl.formatted_address AS destAddress,
            du.full_name AS driverName, du.phone AS driverPhone,
            v.vehicle_model, v.vehicle_number
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     LEFT JOIN drivers d ON d.driver_id = r.driver_id
     LEFT JOIN app_users du ON du.user_id = d.user_id
     LEFT JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     WHERE r.ride_id = ?`,
    [rideId]
  );
  if (!ride) throw notFound('Ride not found');
  return ride;
}

// ==================== Shareable ride link (no account needed) ====================
// Stateless JWT token - no extra DB table needed. 6-hour expiry.

function generateShareToken(rideId) {
  return jwt.sign({ rideId, purpose: 'ride_share' }, process.env.JWT_SECRET, { expiresIn: '6h' });
}

function verifyShareToken(token) {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  if (decoded.purpose !== 'ride_share') {
    throw badRequest('Invalid share token');
  }
  return decoded;
}

async function getPublicRideShareInfo(token) {
  let decoded;
  try {
    decoded = verifyShareToken(token);
  } catch (err) {
    throw badRequest('This share link is invalid or has expired');
  }

  const [[ride]] = await pool.query(
    `SELECT r.status, r.requested_at,
            pl.formatted_address AS pickupAddress, dl.formatted_address AS destAddress,
            du.full_name AS driverName, v.vehicle_model, v.vehicle_number
     FROM rides r
     JOIN locations pl ON pl.location_id = r.pickup_location_id
     JOIN locations dl ON dl.location_id = r.destination_location_id
     LEFT JOIN drivers d ON d.driver_id = r.driver_id
     LEFT JOIN app_users du ON du.user_id = d.user_id
     LEFT JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     WHERE r.ride_id = ?`,
    [decoded.rideId]
  );
  if (!ride) throw notFound('Ride not found');

  return { ...ride, disclaimer: 'Shared for safety purposes via ShareRide-AI.' };
}

// ==================== Admin: SOS review ====================

async function listSOSAlerts() {
  const [rows] = await pool.query(
    `SELECT s.*, u.full_name, u.phone
     FROM sos_alerts s JOIN app_users u ON u.user_id = s.triggered_by_user_id
     ORDER BY s.created_at DESC LIMIT 100`
  );
  return rows;
}

async function updateSOSAlertStatus(sosId, status) {
  if (!['ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
    throw badRequest('status must be ACKNOWLEDGED or RESOLVED');
  }
  const extraSet = status === 'RESOLVED' ? ', resolved_at = NOW()' : '';
  await pool.query(`UPDATE sos_alerts SET status = ?${extraSet} WHERE sos_id = ?`, [status, sosId]);
}

module.exports = {
  addEmergencyContact, listEmergencyContacts, deleteEmergencyContact,
  triggerSOS, getRideSafetyInfo,
  generateShareToken, getPublicRideShareInfo,
  listSOSAlerts, updateSOSAlertStatus,
};