// backend/controllers/driverController.js

const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const driverSessionService = require('../services/driverSessionService');
const rideService = require('../services/rideService');
const documentQualityService = require('../services/documentQualityService');
const notificationService = require('../services/notificationService');

const VALID_DOC_TYPES = ['LICENSE', 'RC_BOOK', 'INSURANCE', 'ID_PROOF', 'PHOTO'];
// All five are mandatory before a driver can go under review/verified.
const REQUIRED_DOC_TYPES = VALID_DOC_TYPES;

// ------------------------------------------------------------------
// POST /api/driver/documents
// multipart/form-data: { documentType, document: <file> }
//
// One document per type per driver: if this type was already
// uploaded, the old file is replaced (and deleted from disk) and the
// existing row is updated back to PENDING for re-review, instead of
// creating a duplicate row. This is what lets a driver "edit/replace"
// a document instead of ending up with two LICENSE rows.
// ------------------------------------------------------------------
async function uploadDocument(req, res, next) {
  try {
    const { documentType, expiryDate } = req.body;

    if (!documentType || !VALID_DOC_TYPES.includes(documentType)) {
      return res.status(400).json({ error: `documentType must be one of: ${VALID_DOC_TYPES.join(', ')}` });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded (field name must be "document")' });
    }

    const [[driverRow]] = await pool.query(
      'SELECT driver_id FROM drivers WHERE user_id = ?', [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }

    const relativePath = `/uploads/driver-documents/${req.file.filename}`;

    const [[existingDoc]] = await pool.query(
      `SELECT document_id, file_path FROM driver_documents WHERE driver_id = ? AND document_type = ? LIMIT 1`,
      [driverRow.driver_id, documentType]
    );

    // expiryDate is optional and only meaningful for LICENSE/INSURANCE,
    // but stored generically - an empty string becomes NULL either way.
    const normalizedExpiryDate = expiryDate ? expiryDate : null;

    if (existingDoc) {
      await pool.query(
        `UPDATE driver_documents
         SET file_path = ?, expiry_date = ?, status = 'PENDING', uploaded_at = NOW(), reviewed_at = NULL
         WHERE document_id = ?`,
        [relativePath, normalizedExpiryDate, existingDoc.document_id]
      );

      // Clean up the old file on disk now that it's been replaced.
      if (existingDoc.file_path) {
        const oldFullPath = path.join(__dirname, '..', existingDoc.file_path);
        fs.unlink(oldFullPath, () => {}); // best-effort, ignore errors
      }
    } else {
      await pool.query(
        `INSERT INTO driver_documents (driver_id, document_type, file_path, expiry_date, status)
         VALUES (?, ?, ?, ?, 'PENDING')`,
        [driverRow.driver_id, documentType, relativePath, normalizedExpiryDate]
      );
    }
    // First document submitted moves the driver from PENDING to
    // UNDER_REVIEW. A driver who was REJECTED and replaces a document
    // also goes back to UNDER_REVIEW, since that's them requesting a
    // fresh look - this is the ONLY way a rejected driver re-enters the
    // review queue, so it must fire for both statuses. VERIFIED drivers
    // are deliberately excluded so a routine document refresh doesn't
    // accidentally kick an already-approved driver back into review.
    const [statusUpdateResult] = await pool.query(
      `UPDATE drivers SET verification_status = 'UNDER_REVIEW'
       WHERE driver_id = ? AND verification_status IN ('PENDING', 'REJECTED')`,
      [driverRow.driver_id]
    );

    // Admin Notifications (spec item #10): every document upload is
    // reported, and the moment the driver actually enters the review
    // queue (the UPDATE above changed a row) is reported separately as
    // "verification requested" - that's the real signal an admin cares
    // about, not just "another file arrived".
    const [[driverUser]] = await pool.query(
      'SELECT full_name FROM app_users WHERE user_id = ?', [req.user.userId]
    );
    const driverName = driverUser?.full_name || 'A driver';

    await notificationService.notifyAdmins(
      existingDoc ? 'DOCUMENT_REUPLOADED' : 'DOCUMENT_UPLOADED',
      existingDoc ? 'Document re-uploaded' : 'Document uploaded',
      `${driverName} ${existingDoc ? 're-uploaded' : 'uploaded'} their ${documentType.replace('_', ' ')}.`
    );

    if (statusUpdateResult.affectedRows > 0) {
      await notificationService.notifyAdmins(
        'VERIFICATION_REQUESTED',
        'Verification requested',
        `${driverName} has submitted documents and is requesting driver verification review.`
      );
    }

    res.status(existingDoc ? 200 : 201).json({
      message: existingDoc ? 'Document replaced successfully' : 'Document uploaded successfully',
      filePath: relativePath,
      documentType,
      replaced: !!existingDoc,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/driver/documents
// Also returns which required document types are still missing, so
// the frontend can show a clear checklist instead of a flat list.
// ------------------------------------------------------------------
async function getMyDocuments(req, res, next) {
  try {
    const [[driverRow]] = await pool.query(
      'SELECT driver_id, verification_status FROM drivers WHERE user_id = ?', [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }

    const [documents] = await pool.query(
      `SELECT document_id, document_type, file_path, expiry_date, status, uploaded_at, reviewed_at
       FROM driver_documents WHERE driver_id = ? ORDER BY uploaded_at DESC`,
      [driverRow.driver_id]
    );

    // Flag anything expiring within 30 days (or already expired) so
    // the frontend can show a warning without recomputing dates itself.
    const now = new Date();
    const documentsWithExpiryFlags = documents.map((d) => {
      if (!d.expiry_date) return { ...d, expiringSoon: false, expired: false };
      const expiry = new Date(d.expiry_date);
      const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
      return { ...d, expiringSoon: daysLeft <= 30 && daysLeft >= 0, expired: daysLeft < 0 };
    });

    const uploadedTypes = new Set(documents.map((d) => d.document_type));
    const missingDocumentTypes = REQUIRED_DOC_TYPES.filter((t) => !uploadedTypes.has(t));
    const allRequiredUploaded = missingDocumentTypes.length === 0;
    const allApproved = allRequiredUploaded && documents.every((d) => d.status === 'APPROVED');

    res.status(200).json({
      verificationStatus: driverRow.verification_status,
      rejectionReason: driverRow.rejection_reason,
      appealMessage: driverRow.appeal_message,
      appealedAt: driverRow.appealed_at,
      documents: documentsWithExpiryFlags,
      requiredDocumentTypes: REQUIRED_DOC_TYPES,
      missingDocumentTypes,
      allRequiredUploaded,
      allApproved,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadDocument, getMyDocuments };

// ------------------------------------------------------------------
// POST /api/driver/online
// Body: { online: true | false }
// Toggles drivers.is_online AND opens/closes a driver_sessions row,
// so online hours are computed from real elapsed time, not guessed.
// ------------------------------------------------------------------
async function setOnlineStatus(req, res, next) {
  try {
    const { online } = req.body;
    const [[driverRow]] = await pool.query(
      'SELECT driver_id, verification_status, rejection_reason, appeal_message, appealed_at FROM drivers WHERE user_id = ?', [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }
    if (online && driverRow.verification_status !== 'VERIFIED') {
      return res.status(403).json({ error: 'Only verified drivers can go online' });
    }

    if (online) {
      await driverSessionService.goOnline(driverRow.driver_id);
    } else {
      await driverSessionService.goOffline(driverRow.driver_id);
    }

    res.status(200).json({ isOnline: !!online });
  } catch (err) {
    next(err);
  }
}

module.exports.setOnlineStatus = setOnlineStatus;

// ------------------------------------------------------------------
// GET /api/driver/summary
//
// Everything the driver dashboard needs in one call: vehicle details
// (+ photo), today's and this-month's earnings, and ride counts by
// status. Earnings come from fare_calculations.final_fare for rides
// this driver actually completed - normal_estimated_fare is used as
// a fallback for older rows where final_fare was never set.
// ------------------------------------------------------------------
async function getMySummary(req, res, next) {
  try {
       const [[driverRow]] = await pool.query(
      `SELECT d.driver_id, d.verification_status, d.license_number, d.average_rating, d.is_online,
              v.vehicle_id, v.vehicle_type, v.vehicle_model, v.vehicle_number,
              v.seat_capacity, v.photo_path
       FROM drivers d
       LEFT JOIN vehicles v ON v.driver_id = d.driver_id
       WHERE d.user_id = ?`,
      [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }

    const onlineSecondsToday = await driverSessionService.getOnlineSecondsToday(driverRow.driver_id);
    const performance = await rideService.getDriverPerformance(driverRow.driver_id, req.user.userId);

    const [[ratingCount]] = await pool.query(
      `SELECT COUNT(*) AS totalRatings FROM ratings WHERE rated_user_id = ?`,
      [req.user.userId]
    );

    const [[rideCounts]] = await pool.query(
      `SELECT
         COUNT(*) AS totalRides,
         SUM(CASE WHEN status = 'RIDE_COMPLETED' THEN 1 ELSE 0 END) AS completedRides,
         SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledRides
       FROM rides WHERE driver_id = ?`,
      [driverRow.driver_id]
    );

    const [[earnings]] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN DATE(r.completed_at) = CURDATE() THEN COALESCE(fc.final_fare, fc.normal_estimated_fare) ELSE 0 END), 0) AS todayEarnings,
         COALESCE(SUM(CASE WHEN YEAR(r.completed_at) = YEAR(CURDATE()) AND MONTH(r.completed_at) = MONTH(CURDATE()) THEN COALESCE(fc.final_fare, fc.normal_estimated_fare) ELSE 0 END), 0) AS monthEarnings,
         COALESCE(SUM(COALESCE(fc.final_fare, fc.normal_estimated_fare)), 0) AS lifetimeEarnings
       FROM rides r
       LEFT JOIN fare_calculations fc ON fc.ride_id = r.ride_id
       WHERE r.driver_id = ? AND r.status = 'RIDE_COMPLETED'`,
      [driverRow.driver_id]
    );

    res.status(200).json({
      vehicle: driverRow.vehicle_id ? {
        vehicleType: driverRow.vehicle_type,
        vehicleModel: driverRow.vehicle_model,
        vehicleNumber: driverRow.vehicle_number,
        seatCapacity: driverRow.seat_capacity,
        photoPath: driverRow.photo_path,
      } : null,
            licenseNumber: driverRow.license_number,
      rating: {
        average: Number(ratingCount.totalRatings) > 0 && driverRow.average_rating != null
          ? parseFloat(driverRow.average_rating)
          : null,
        count: Number(ratingCount.totalRatings) || 0,
      },
      rideCounts: {
        total: Number(rideCounts.totalRides) || 0,
        completed: Number(rideCounts.completedRides) || 0,
        cancelled: Number(rideCounts.cancelledRides) || 0,
      },
      earnings: {
        today: Number(earnings.todayEarnings) || 0,
        month: Number(earnings.monthEarnings) || 0,
        lifetime: Number(earnings.lifetimeEarnings) || 0,
      },
      online: {
        isOnline: !!driverRow.is_online,
        onlineSecondsToday,
        // Only meaningful once there's been some online time today -
        // avoids a misleading "₹0/hr" or divide-by-zero flash on load.
        earningsPerHourToday: onlineSecondsToday > 60
          ? Math.round((Number(earnings.todayEarnings) || 0) / (onlineSecondsToday / 3600))
          : null,
      },
      performance,
    });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/driver/vehicle-photo
// multipart/form-data: { photo: <file> }
// Replaces the existing vehicle photo the same way document uploads
// do - deletes the old file from disk and updates in place.
// ------------------------------------------------------------------
async function uploadVehiclePhoto(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded (field name must be "photo")' });
    }

    const [[driverRow]] = await pool.query(
      `SELECT v.vehicle_id, v.photo_path FROM drivers d
       JOIN vehicles v ON v.driver_id = d.driver_id
       WHERE d.user_id = ?`,
      [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Vehicle not found for this driver' });
    }

    const relativePath = `/uploads/vehicle-photos/${req.file.filename}`;

    await pool.query('UPDATE vehicles SET photo_path = ? WHERE vehicle_id = ?', [relativePath, driverRow.vehicle_id]);

    if (driverRow.photo_path) {
      fs.unlink(path.join(__dirname, '..', driverRow.photo_path), () => {}); // best-effort
    }

    res.status(200).json({ message: 'Vehicle photo updated', photoPath: relativePath });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// POST /api/drivers/appeal
// Body: { message }
// Only a REJECTED driver can appeal. Re-enters them into the review
// queue (UNDER_REVIEW) and notifies admins with their appeal message -
// this is the actual mechanism behind "the driver can then correct
// the issue and resubmit" from the verification flow.
// ------------------------------------------------------------------
async function submitAppeal(req, res, next) {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'An appeal message is required' });
    }

    const [[driverRow]] = await pool.query(
      'SELECT driver_id, verification_status FROM drivers WHERE user_id = ?', [req.user.userId]
    );
    if (!driverRow) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }
    if (driverRow.verification_status !== 'REJECTED') {
      return res.status(400).json({ error: 'Only a rejected driver can submit an appeal' });
    }

    await pool.query(
      `UPDATE drivers SET verification_status = 'UNDER_REVIEW', appeal_message = ?, appealed_at = NOW() WHERE driver_id = ?`,
      [message.trim(), driverRow.driver_id]
    );

    const [[driverUser]] = await pool.query('SELECT full_name FROM app_users WHERE user_id = ?', [req.user.userId]);
    await notificationService.notifyAdmins(
      'DRIVER_APPEAL',
      'Driver appeal submitted',
      `${driverUser?.full_name || 'A driver'} has appealed their rejection: "${message.trim()}"`
    );

    res.status(200).json({ message: 'Appeal submitted. Your account is back under review.' });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/driver/location
// Body: { lat, lng }
// Updates the driver's real last-known GPS position. This column
// existed in the schema but was never actually written to anywhere -
// the driver dashboard map only ever showed a one-time snapshot from
// when the page first loaded, never refreshed as the driver moved.
// ------------------------------------------------------------------
async function updateLocation(req, res, next) {
  try {
    const { lat, lng } = req.body;
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ error: 'lat and lng must both be numbers' });
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'lat/lng out of valid range' });
    }

    await pool.query(
      'UPDATE drivers SET current_lat = ?, current_lng = ? WHERE user_id = ?',
      [lat, lng, req.user.userId]
    );

    res.status(200).json({ message: 'Location updated' });
  } catch (err) {
    next(err);
  }
}

module.exports.submitAppeal = submitAppeal;
module.exports.getMySummary = getMySummary;
module.exports.uploadVehiclePhoto = uploadVehiclePhoto;
module.exports.updateLocation = updateLocation;