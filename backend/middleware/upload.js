// backend/middleware/upload.js
// Reusable multer upload factory. Each call creates an independent
// uploader pointed at its own subfolder under backend/uploads/ -
// used for driver documents, profile avatars, and vehicle photos.
// Files are stored locally; a production system would use S3 or
// similar cloud storage instead.

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOCUMENT_MIME_TYPES = [...IMAGE_MIME_TYPES, 'application/pdf'];

function makeUploader({ subfolder, allowedMimeTypes, maxSizeMB }) {
  const uploadDir = path.join(__dirname, '..', 'uploads', subfolder);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      // req.user is already set here because verifyToken middleware runs
      // BEFORE this in the route chain - order matters in the route files.
      const uniqueSuffix = `${req.user.userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
    },
  });

  function fileFilter(req, file, cb) {
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Only ${allowedMimeTypes.includes('application/pdf') ? 'JPG, PNG, WEBP, or PDF' : 'JPG, PNG, or WEBP'} files are allowed`), false);
    }
  }

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
  });
}

// Driver verification documents (licence, RC book, insurance, etc) -
// same behavior as before this file was generalized.
const uploadDocument = makeUploader({
  subfolder: 'driver-documents',
  allowedMimeTypes: DOCUMENT_MIME_TYPES,
  maxSizeMB: 5,
});

// Profile photo - any role (passenger, driver, admin).
const uploadAvatar = makeUploader({
  subfolder: 'avatars',
  allowedMimeTypes: IMAGE_MIME_TYPES,
  maxSizeMB: 3,
});

// Vehicle photo - drivers only.
const uploadVehiclePhoto = makeUploader({
  subfolder: 'vehicle-photos',
  allowedMimeTypes: IMAGE_MIME_TYPES,
  maxSizeMB: 3,
});

// Backwards-compatible default export (existing route files import this
// directly as `upload` for the document endpoint).
module.exports = uploadDocument;
module.exports.uploadDocument = uploadDocument;
module.exports.uploadAvatar = uploadAvatar;
module.exports.uploadVehiclePhoto = uploadVehiclePhoto;