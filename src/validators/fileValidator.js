const Joi = require('joi');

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

module.exports = {
  updateFileSchema,
  paginationSchema,
  fileIdParamSchema,
};
