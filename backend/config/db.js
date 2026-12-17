// backend/config/db.js
// Creates a reusable MySQL connection pool.
// Every controller/service imports `pool` from here instead of
// opening its own connection - this is a standard production pattern.

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DATABASE_HOST,
  port: process.env.DATABASE_PORT,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Quick self-test used at server startup so a broken DB config
// fails loudly at boot instead of silently on the first request.
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL connected:', process.env.DATABASE_NAME);
    connection.release();
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  }
}

module.exports = { pool, testConnection };