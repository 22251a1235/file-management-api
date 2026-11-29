const AuthService = require('../services/authService');

/**
 * Authentication Controller
 * Handles incoming HTTP requests for user authentication.
 */
class AuthController {
  /**
   * Handle user registration: POST /api/auth/register
   */
  static async register(req, res, next) {
    try {
      const { username, email, password } = req.body;

      // Basic parameter guard (full Joi schema validation added in Milestone 6)
      if (!username || !email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Please provide username, email, and password.',
          error: 'MISSING_FIELDS',
        });
      }

      const result = await AuthService.register({ username, email, password });

      return res.status(201).json({
        success: true,
        message: 'User registered successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handle user login: POST /api/auth/login
   */
  static async login(req, res, next) {
    try {
      // Accept either 'identifier' or 'email' or 'username'
      const identifier = req.body.identifier || req.body.email || req.body.username;
      const { password } = req.body;

      if (!identifier || !password) {
        return res.status(400).json({
          success: false,
          message: 'Please provide email/username and password.',
          error: 'MISSING_FIELDS',
        });
      }

      const result = await AuthService.login({ identifier, password });

      return res.status(200).json({
        success: true,
        message: 'Login successful.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handle retrieving current authenticated user profile: GET /api/auth/profile
   */
  static async getProfile(req, res, next) {
    try {
      return res.status(200).json({
        success: true,
        message: 'User profile retrieved successfully.',
        data: {
          user: req.user,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AuthController;
