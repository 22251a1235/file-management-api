const logger = require('../config/logger');

/**
 * Centralized Global Error Handling Middleware
 * Intercepts all errors propagated via next(err), logs them with Winston,
 * and formats clean, secure, standardized JSON responses.
 */
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let errorCode = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected internal server error occurred.';
  let details = err.details || null;

  // Handle SQLite constraint violations (e.g. UNIQUE constraint failed)
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    statusCode = 409;
    errorCode = 'DUPLICATE_ENTRY';
    message = 'A record with these details already exists.';
  } else if (err.code && err.code.startsWith('SQLITE_')) {
    statusCode = 500;
    errorCode = 'DATABASE_ERROR';
    message = 'A database operation error occurred.';
  }

  // Handle JWT specific errors if not already caught
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorCode = 'INVALID_TOKEN';
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorCode = 'TOKEN_EXPIRED';
    message = 'Authentication token has expired. Please log in again.';
  }

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    errorCode = err.code || 'UPLOAD_ERROR';
    message = err.message;
  }

  // Log error using Winston
  if (statusCode >= 500) {
    logger.error(`${errorCode}: ${message}`, {
      method: req.method,
      url: req.originalUrl,
      stack: err.stack,
      statusCode,
    });
  } else {
    logger.warn(`${errorCode}: ${message}`, {
      method: req.method,
      url: req.originalUrl,
      statusCode,
    });
  }

  // Response object
  const response = {
    success: false,
    message,
    error: errorCode,
  };

  if (details) {
    response.details = details;
  }

  // Only attach stack trace in development mode for debugging
  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

module.exports = errorHandler;
