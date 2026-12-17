// backend/utils/generateOTP.js
// Generates a secure 6-digit numeric OTP.

const crypto = require('crypto');

function generateOTP() {
  // crypto.randomInt is cryptographically secure, unlike Math.random()
  return crypto.randomInt(100000, 999999).toString();
}

module.exports = { generateOTP };