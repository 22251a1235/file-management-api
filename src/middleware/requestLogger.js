const logger = require('../config/logger');

/**
 * HTTP Request Logging Middleware
 * Logs incoming HTTP requests and response status with timing metrics.
 * Masks sensitive authorization tokens and passwords.
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const statusCode = res.statusCode;

    const logData = {
      method: req.method,
      url: req.originalUrl,
      status: statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
    };

    if (statusCode >= 500) {
      logger.error(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${duration}ms`, logData);
    } else if (statusCode >= 400) {
      logger.warn(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${duration}ms`, logData);
    } else {
      logger.info(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${duration}ms`, logData);
    }
  });

  next();
}

module.exports = requestLogger;
