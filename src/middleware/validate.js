const Joi = require('joi');

/**
 * Joi Validation Schemas
 */
const registerSchema = Joi.object({
  username: Joi.string()
    .pattern(/^[a-zA-Z0-9_]+$/)
    .min(3)
    .max(30)
    .required()
    .messages({
      'string.base': 'Username must be a string.',
      'string.pattern.base': 'Username can only contain alphanumeric characters and underscores.',
      'string.min': 'Username must be at least {#limit} characters long.',
      'string.max': 'Username cannot exceed {#limit} characters.',
      'any.required': 'Username is a required field.',
    }),

  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Please provide a valid email address.',
      'any.required': 'Email is a required field.',
    }),

  password: Joi.string()
    .min(6)
    .max(100)
    .required()
    .messages({
      'string.min': 'Password must be at least {#limit} characters long.',
      'string.max': 'Password cannot exceed {#limit} characters.',
      'any.required': 'Password is a required field.',
    }),
});

const loginSchema = Joi.object({
  identifier: Joi.string()
    .required()
    .messages({
      'any.required': 'Email or username is required for login.',
      'string.empty': 'Email or username cannot be empty.',
    }),

  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Password is required for login.',
      'string.empty': 'Password cannot be empty.',
    }),
});

const updateFileSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(255)
    .required()
    .messages({
      'string.base': 'File name must be a string.',
      'string.empty': 'File name cannot be empty.',
      'string.min': 'File name must be at least {#limit} character long.',
      'string.max': 'File name cannot exceed {#limit} characters.',
      'any.required': 'The "name" field is required to rename a file.',
    }),
});

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a valid number.',
    'number.min': 'Page must be at least 1.',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a valid number.',
    'number.min': 'Limit must be at least 1.',
    'number.max': 'Limit cannot exceed 100 items per page.',
  }),
});

const fileIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'File ID must be a numeric integer.',
    'number.positive': 'File ID must be a positive integer.',
    'any.required': 'File ID is required in the URL parameter.',
  }),
});

/**
 * Reusable Joi Validation Middleware Factory
 */
function createValidator(schema, source, options = {}) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      ...options,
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

    req[source] = value;
    next();
  };
}

const validateBody = (schema) => createValidator(schema, 'body', { stripUnknown: true });
const validateQuery = (schema) => createValidator(schema, 'query', { stripUnknown: true });
const validateParams = (schema) => createValidator(schema, 'params');

module.exports = {
  validateBody,
  validateQuery,
  validateParams,
  registerSchema,
  loginSchema,
  updateFileSchema,
  paginationSchema,
  fileIdParamSchema,
};
