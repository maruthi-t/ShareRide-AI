// backend/utils/jwtHelper.js
// Central place for creating and verifying JWTs.
// Keeping this in one file means the JWT_SECRET is only read here.

const jwt = require('jsonwebtoken');
require('dotenv').config();

function generateToken(payload) {
  // payload should be small and non-sensitive, e.g. { userId, role }
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function verifyToken(token) {
  // Throws if invalid/expired - caller must catch
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = { generateToken, verifyToken };