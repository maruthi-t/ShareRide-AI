// backend/controllers/anomalyController.js

const anomalyService = require('../services/anomalyService');
const activityService = require('../services/adminActivityService');

// ------------------------------------------------------------------
// POST /api/admin/anomaly/scan
// Admin-only. Runs the full scan and saves any flagged users as
// fraud_alerts (status PENDING_REVIEW - never auto-banned).
// ------------------------------------------------------------------
async function scan(req, res, next) {
  try {
    const scanResult = await anomalyService.runAnomalyScan();
    const alertsSaved = await anomalyService.saveFlaggedAlerts(scanResult.results || []);

    res.status(200).json({ ...scanResult, alertsSaved });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// GET /api/admin/anomaly/alerts
// Admin-only. Lists fraud alerts for manual review.
// ------------------------------------------------------------------
async function listAlerts(req, res, next) {
  try {
    const alerts = await anomalyService.listFraudAlerts();
    res.status(200).json({ alerts });
  } catch (err) {
    next(err);
  }
}

// ------------------------------------------------------------------
// PATCH /api/admin/anomaly/alerts/:id/review
// Body: { status: "REVIEWED" | "DISMISSED" }
// Admin-only. This is the human-in-the-loop step required by the spec -
// the system flags, a person decides.
// ------------------------------------------------------------------
async function reviewAlert(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['REVIEWED', 'DISMISSED'].includes(status)) {
      return res.status(400).json({ error: 'status must be REVIEWED or DISMISSED' });
    }

    await anomalyService.reviewAlert(id, req.user.userId, status);
    await activityService.logActivity(req.user.userId, `ANOMALY_${status}`, 'FRAUD_ALERT', id);
    res.status(200).json({ message: 'Alert updated' });
  } catch (err) {
    next(err);
  }
}

module.exports = { scan, listAlerts, reviewAlert };