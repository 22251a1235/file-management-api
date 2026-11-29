const express = require('express');
const AuthController = require('../controllers/authController');
const authenticate = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validate');
const { registerSchema, loginSchema } = require('../validators/authValidator');

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user account with Joi schema validation
 * @access  Public
 */
router.post('/register', validateBody(registerSchema), AuthController.register);

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user & return JWT token with Joi validation
 * @access  Public
 */
router.post('/login', validateBody(loginSchema), AuthController.login);

/**
 * @route   GET /api/auth/profile
 * @desc    Get logged in user profile
 * @access  Private (Requires Bearer Token)
 */
router.get('/profile', authenticate, AuthController.getProfile);

module.exports = router;
