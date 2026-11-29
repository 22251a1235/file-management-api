const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Resolve and ensure upload storage directory exists
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './storage');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 1. Configure Multer Disk Storage Engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique, collision-proof filename using timestamp + random hex
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

// 2. Define File Filter (Type Validation)
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = (
    process.env.ALLOWED_MIME_TYPES ||
    'image/jpeg,image/png,image/gif,application/pdf,text/plain,application/json'
  )
    .split(',')
    .map((type) => type.trim().toLowerCase());

  if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    const error = new Error(
      `Unsupported file type '${file.mimetype}'. Allowed types: ${allowedMimeTypes.join(', ')}`
    );
    error.code = 'UNSUPPORTED_FILE_TYPE';
    error.statusCode = 400;
    cb(error, false);
  }
};

// 3. Configure Size Limits (Default: 10 MB)
const maxFileSizeMB = parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10;
const limits = {
  fileSize: maxFileSizeMB * 1024 * 1024,
};

// Internal Multer instance
const upload = multer({
  storage,
  fileFilter,
  limits,
});

/**
 * Middleware wrapper for single file upload with field name 'file'.
 * Captures Multer and file validation errors, drains leftover stream,
 * and formats standard JSON error responses.
 */
function uploadSingleFile(req, res, next) {
  const singleUpload = upload.single('file');

  singleUpload(req, res, (err) => {
    if (err) {
      // Drain remaining stream to prevent socket reset (ECONNRESET) on clients
      req.on('data', () => {});
      req.resume();

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: `File size exceeds the maximum limit of ${maxFileSizeMB} MB.`,
            error: 'FILE_TOO_LARGE',
          });
        }
        return res.status(400).json({
          success: false,
          message: `File upload error: ${err.message}`,
          error: err.code,
        });
      }

      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message,
        error: err.code || 'INVALID_FILE',
      });
    }

    next();
  });
}

module.exports = {
  uploadSingleFile,
  uploadDir,
};
