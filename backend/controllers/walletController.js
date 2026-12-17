// backend/controllers/walletController.js

const { pool } = require('../config/db');
const walletService = require('../services/walletService');

async function resolveDriverId(userId) {
  const [[row]] = await pool.query('SELECT driver_id FROM drivers WHERE user_id = ?', [userId]);
  return row ? row.driver_id : null;
}

// GET /api/driver/wallet
async function getWallet(req, res, next) {
  try {
    const driverId = await resolveDriverId(req.user.userId);
    if (!driverId) return res.status(404).json({ error: 'Driver profile not found' });
    const summary = await walletService.getWalletSummary(driverId);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
}

// POST /api/driver/wallet/withdraw  Body: { amount }
async function requestWithdrawal(req, res, next) {
  try {
    const driverId = await resolveDriverId(req.user.userId);
    if (!driverId) return res.status(404).json({ error: 'Driver profile not found' });
    const summary = await walletService.requestWithdrawal(driverId, req.body.amount);
    res.status(201).json(summary);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

module.exports = { getWallet, requestWithdrawal };
