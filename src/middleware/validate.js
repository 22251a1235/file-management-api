/**
 * Reusable Joi Request Validation Middleware
 */

/**
 * Validate incoming request body against a Joi schema.
 * @param {Object} schema - Joi schema
 */
function validateBody(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/['"]/g, ''),
      }));

      return res.status(400).json({
        success: false,
        message: details.map((d) => d.message).join('. '),
        error: 'VALIDATION_ERROR',
        details,
      });
    }

    req.body = value;
    next();
  };
}

/**
 * Validate incoming URL query parameters against a Joi schema.
 * @param {Object} schema - Joi schema
 */
function validateQuery(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/['"]/g, ''),
      }));

      return res.status(400).json({
        success: false,
        message: details.map((d) => d.message).join('. '),
        error: 'VALIDATION_ERROR',
        details,
      });
    }

    req.query = value;
    next();
  };
}

/**
 * Validate incoming route parameters against a Joi schema.
 * @param {Object} schema - Joi schema
 */
function validateParams(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/['"]/g, ''),
      }));

      return res.status(400).json({
        success: false,
        message: details.map((d) => d.message).join('. '),
        error: 'VALIDATION_ERROR',
        details,
      });
    }

    req.params = value;
    next();
  };
}

module.exports = {
  validateBody,
  validateQuery,
  validateParams,
};
