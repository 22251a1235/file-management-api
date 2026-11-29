const { db } = require('../config/db');

/**
 * User Model
 * Encapsulates all database operations for the 'users' table using prepared statements.
 */
class UserModel {
  /**
   * Create a new user record.
   * @param {Object} userData - { username, email, password }
   * @returns {Object} The created user (excluding password)
   */
  static create({ username, email, password }) {
    const stmt = db.prepare(`
      INSERT INTO users (username, email, password)
      VALUES (?, ?, ?)
    `);

    const result = stmt.run(username, email, password);
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find a user by their unique ID.
   * @param {number} id
   * @returns {Object|null}
   */
  static findById(id) {
    const stmt = db.prepare(`
      SELECT id, username, email, created_at
      FROM users
      WHERE id = ?
    `);
    return stmt.get(id) || null;
  }

  /**
   * Find a user by email (includes hashed password for authentication verification).
   * @param {string} email
   * @returns {Object|null}
   */
  static findByEmail(email) {
    const stmt = db.prepare(`
      SELECT id, username, email, password, created_at
      FROM users
      WHERE email = ?
    `);
    return stmt.get(email) || null;
  }

  /**
   * Find a user by username.
   * @param {string} username
   * @returns {Object|null}
   */
  static findByUsername(username) {
    const stmt = db.prepare(`
      SELECT id, username, email, password, created_at
      FROM users
      WHERE username = ?
    `);
    return stmt.get(username) || null;
  }

  /**
   * Check if a user exists with a given email or username.
   * @param {string} email
   * @param {string} username
   * @returns {Object|null}
   */
  static findExisting(email, username) {
    const stmt = db.prepare(`
      SELECT id, email, username
      FROM users
      WHERE email = ? OR username = ?
    `);
    return stmt.get(email, username) || null;
  }

  /**
   * Delete a user by ID (cascades to files).
   * @param {number} id
   * @returns {boolean}
   */
  static delete(id) {
    const stmt = db.prepare(`DELETE FROM users WHERE id = ?`);
    const result = stmt.run(id);
    return result.changes > 0;
  }
}

module.exports = UserModel;
