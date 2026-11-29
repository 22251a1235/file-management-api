/**
 * Custom Operational Error Class
 * Distinguishes known operational errors from programming bugs.
 */
class AppError extends Error {
  /**
   * @param {string} message - Human-readable error description
   * @param {number} statusCode - HTTP status code (e.g. 400, 401, 403, 404, 409)
   * @param {string} code - Machine-readable error code (e.g. 'FILE_NOT_FOUND')
   * @param {Array|Object} [details] - Optional validation details
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
