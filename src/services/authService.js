const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const logger = require('../config/logger');

/**
 * Authentication Service
 * Implements business logic for user registration, credential verification, and token signing.
 */
class AuthService {
  /**
   * Generate a signed JSON Web Token (JWT).
   * @param {Object} payload - User identification { id, username, email }
   * @returns {string} Signed JWT token string
   */
  static generateToken(payload) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not defined.');
    }

    return jwt.sign(
      {
        id: payload.id,
        username: payload.username,
        email: payload.email,
      },
      secret,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );
  }

  /**
   * Register a new user account.
   * @param {Object} userData - { username, email, password }
   * @returns {Promise<Object>} { user, token }
   */
  static async register({ username, email, password }) {
    // 1. Check if username or email is already taken
    const existingUser = UserModel.findExisting(email, username);
    if (existingUser) {
      const field = existingUser.email.toLowerCase() === email.toLowerCase() ? 'Email' : 'Username';
      const error = new Error(`${field} is already registered.`);
      error.statusCode = 409;
      error.code = 'USER_ALREADY_EXISTS';
      throw error;
    }

    // 2. Hash the password with bcrypt (salt rounds = 10)
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 3. Save new user into SQLite database
    const newUser = UserModel.create({
      username,
      email: email.toLowerCase(),
      password: hashedPassword,
    });

    // 4. Generate authentication token
    const token = this.generateToken(newUser);

    logger.info(`New user registered: "${newUser.username}" (ID: ${newUser.id})`, {
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
    });

    return {
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        created_at: newUser.created_at,
      },
      token,
    };
  }

  /**
   * Authenticate a user by credentials and return an access token.
   * @param {Object} credentials - { identifier (email or username), password }
   * @returns {Promise<Object>} { user, token }
   */
  static async login({ identifier, password }) {
    // 1. Find user by either email or username
    const user = identifier.includes('@')
      ? UserModel.findByEmail(identifier.toLowerCase())
      : UserModel.findByUsername(identifier);

    // Use generic error message to prevent user enumeration attacks
    if (!user) {
      logger.warn(`Authentication failed: User identifier "${identifier}" not found.`, { identifier });
      const error = new Error('Invalid email/username or password.');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    // 2. Compare plain password with bcrypt hash
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      logger.warn(`Authentication failed: Invalid password attempt for user ID ${user.id}.`, {
        userId: user.id,
      });
      const error = new Error('Invalid email/username or password.');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    // 3. Generate JWT
    const token = this.generateToken(user);

    logger.info(`User logged in successfully: "${user.username}" (ID: ${user.id})`, {
      userId: user.id,
    });

    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        created_at: user.created_at,
      },
      token,
    };
  }
}

module.exports = AuthService;
