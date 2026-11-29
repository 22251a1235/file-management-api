const Joi = require('joi');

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

module.exports = {
  registerSchema,
  loginSchema,
};
