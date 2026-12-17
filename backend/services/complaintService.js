// backend/services/complaintService.js
// Covers both general complaints and accident reports (accident reports
// are just complaints with category=SAFETY - see infoController's
// accidentReporting section for how this is presented to the user).

const { pool } = require('../config/db');
const groqService = require('./groqService');

function badRequest(msg) { const e = new Error(msg); e.status = 400; return e; }

async function fileComplaint(userId, rideId, description, category) {
  let finalCategory = category;

  if (!finalCategory) {
    try {
      finalCategory = await groqService.classifyComplaint(description);
    } catch (err) {
      // Groq being unavailable should never block someone from filing
      // a complaint - fall back to a safe default and continue.
      finalCategory = 'OTHER';
    }
  }

  const [result] = await pool.query(
    `INSERT INTO complaints (user_id, ride_id, category, description, status) VALUES (?, ?, ?, ?, 'OPEN')`,
    [userId, rideId || null, finalCategory, description]
  );

  return { complaintId: result.insertId, category: finalCategory };
}

async function listMyComplaints(userId) {
  const [rows] = await pool.query(
    `SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC`, [userId]
  );
  return rows;
}

async function listAllComplaints() {
  const [rows] = await pool.query(
    `SELECT c.*, u.full_name, u.email
     FROM complaints c JOIN app_users u ON u.user_id = c.user_id
     ORDER BY c.created_at DESC LIMIT 200`
  );
  return rows;
}

async function updateComplaintStatus(complaintId, status) {
  if (!['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(status)) {
    throw badRequest('status must be OPEN, IN_PROGRESS, or RESOLVED');
  }
  await pool.query(`UPDATE complaints SET status = ? WHERE complaint_id = ?`, [status, complaintId]);
}

module.exports = { fileComplaint, listMyComplaints, listAllComplaints, updateComplaintStatus };