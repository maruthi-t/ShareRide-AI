// backend/services/walletService.js
//
// IMPORTANT HONESTY NOTE: this prototype has no payment processor
// integration (no Razorpay/Stripe/bank rails). A "withdrawal" here is
// a DB record of a REQUEST, computed against real ride earnings - it
// does not move real money. The withdrawable balance shrinks by the
// requested amount immediately (so the UI can't be used to request
// more than is actually available), but nothing gets deposited
// anywhere. The frontend must say this plainly, not imply a real payout.

const { pool } = require('../config/db');

async function getLifetimeEarnings(driverId) {
  const [[row]] = await pool.query(
    `SELECT COALESCE(SUM(COALESCE(fc.final_fare, fc.normal_estimated_fare)), 0) AS lifetimeEarnings
     FROM rides r
     JOIN fare_calculations fc ON fc.ride_id = r.ride_id
     WHERE r.driver_id = ? AND r.status = 'RIDE_COMPLETED'`,
    [driverId]
  );
  return Number(row.lifetimeEarnings) || 0;
}

async function getTotalWithdrawn(driverId) {
  const [[row]] = await pool.query(
    `SELECT COALESCE(SUM(amount), 0) AS totalWithdrawn FROM wallet_withdrawals WHERE driver_id = ?`,
    [driverId]
  );
  return Number(row.totalWithdrawn) || 0;
}

async function getWalletSummary(driverId) {
  const [lifetimeEarnings, totalWithdrawn] = await Promise.all([
    getLifetimeEarnings(driverId),
    getTotalWithdrawn(driverId),
  ]);
  const [history] = await pool.query(
    `SELECT withdrawal_id, amount, requested_at FROM wallet_withdrawals
     WHERE driver_id = ? ORDER BY requested_at DESC LIMIT 20`,
    [driverId]
  );
  return {
    lifetimeEarnings,
    totalWithdrawn,
    withdrawableBalance: Math.max(0, lifetimeEarnings - totalWithdrawn),
    history,
  };
}

async function requestWithdrawal(driverId, amount) {
  const numericAmount = Number(amount);
  if (!numericAmount || numericAmount <= 0) {
    const err = new Error('Withdrawal amount must be greater than zero');
    err.statusCode = 400;
    throw err;
  }

  const summary = await getWalletSummary(driverId);
  if (numericAmount > summary.withdrawableBalance) {
    const err = new Error('Withdrawal amount exceeds your withdrawable balance');
    err.statusCode = 400;
    throw err;
  }

  await pool.query(
    `INSERT INTO wallet_withdrawals (driver_id, amount) VALUES (?, ?)`,
    [driverId, numericAmount]
  );

  return getWalletSummary(driverId);
}

module.exports = { getWalletSummary, requestWithdrawal };
