const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');

/**
 * Authentication Middleware
 * Validates the Authorization Bearer token on incoming protected HTTP requests.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  // 1. Verify Authorization header is present and properly formatted
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.on('data', () => {});
    req.resume();
    return res.status(401).json({
      success: false,
      message: 'Authentication token is missing. Format: Bearer <token>',
      error: 'UNAUTHORIZED',
    });
  }

  // 2. Extract the JWT token string
  const token = authHeader.split(' ')[1];

  try {
    // 3. Verify cryptographic signature and expiration
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Confirm the user still exists in the database
    const user = UserModel.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
        error: 'USER_NOT_FOUND',
      });
    }

    // 5. Attach authenticated user object to the request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication token has expired. Please log in again.',
        error: 'TOKEN_EXPIRED',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
      error: 'INVALID_TOKEN',
    });
  }
}

module.exports = authenticate;
