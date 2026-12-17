// frontend/src/services/walletService.js
// Wraps /api/driver/wallet - real earnings-based withdrawal RECORDS.
// See backend/services/walletService.js for the honesty note: no
// actual money movement happens, this is a recorded request only.

import api from './api.js';

export async function getWallet() {
  const res = await api.get('/driver/wallet');
  return res.data;
}

export async function requestWithdrawal(amount) {
  const res = await api.post('/driver/wallet/withdraw', { amount });
  return res.data;
}
