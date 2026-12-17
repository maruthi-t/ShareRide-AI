// backend/services/documentQualityService.js
//
// HONESTY NOTE: these are deterministic, rule-based checks - not an
// AI/ML model. No confidence score is invented. Two checks only:
//   1. Duplicate detection - exact byte-for-byte match via SHA-256,
//      against every other document ever uploaded (any driver, any
//      type). A real duplicate always has an identical hash; this
//      never has false positives, only false negatives (a rescan or
//      re-compression of the same physical document won't match).
//   2. Low-quality heuristic - a very small file size for an image
//      is a reasonable (not certain) signal of a low-resolution or
//      heavily compressed scan. This is explicitly a heuristic, and
//      the UI must say so, not claim certainty.

const fs = require('fs');
const crypto = require('crypto');
const { pool } = require('../config/db');

// Below this, a JPEG/PNG document photo is unusually small for a
// legible ID/licence/insurance scan. PDFs are exempt (text-based PDFs
// are legitimately tiny).
const LOW_QUALITY_IMAGE_BYTES = 40 * 1024; // 40 KB

function computeFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function isLowQuality(fileSizeBytes, mimetype) {
  if (mimetype === 'application/pdf') return false;
  return fileSizeBytes > 0 && fileSizeBytes < LOW_QUALITY_IMAGE_BYTES;
}

// Finds another document (any driver, any type) with the same file
// hash, excluding the document currently being checked.
async function findDuplicate(fileHash, excludeDocumentId) {
  const [[row]] = await pool.query(
    `SELECT dd.document_id, dd.document_type, u.full_name AS driverName
     FROM driver_documents dd
     JOIN drivers d ON d.driver_id = dd.driver_id
     JOIN app_users u ON u.user_id = d.user_id
     WHERE dd.file_hash = ? AND dd.document_id != ?
     LIMIT 1`,
    [fileHash, excludeDocumentId || 0]
  );
  return row || null;
}

// Attaches { lowQuality, duplicateOf } to each row in a documents
// array, in one batched query rather than one query per document.
async function attachQualityFlags(documents) {
  if (documents.length === 0) return documents;

  const hashes = documents.map((d) => d.file_hash).filter(Boolean);
  let duplicateRows = [];
  if (hashes.length > 0) {
    const [rows] = await pool.query(
      `SELECT file_hash, document_id, document_type FROM driver_documents WHERE file_hash IN (?)`,
      [hashes]
    );
    duplicateRows = rows;
  }

  return documents.map((d) => {
    const lowQuality = d.file_size_bytes != null && isLowQuality(d.file_size_bytes, guessMimetype(d.file_path));
    const otherMatch = d.file_hash
      ? duplicateRows.find((r) => r.file_hash === d.file_hash && r.document_id !== d.document_id)
      : null;
    return { ...d, lowQuality, duplicateOf: otherMatch ? otherMatch.document_type : null };
  });
}

function guessMimetype(filePath) {
  if (!filePath) return '';
  if (filePath.toLowerCase().endsWith('.pdf')) return 'application/pdf';
  return 'image/*';
}

module.exports = { computeFileHash, isLowQuality, findDuplicate, attachQualityFlags };
