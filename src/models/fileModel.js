const { db } = require('../config/db');

/**
 * File Model
 * Encapsulates all database operations for the 'files' table using prepared statements.
 */
class FileModel {
  /**
   * Insert a new file record into the database.
   * @param {Object} fileData - { name, type, uploaded_by, stored_name, size }
   * @returns {Object} The created file record
   */
  static create({ name, type, uploaded_by, stored_name, size }) {
    const stmt = db.prepare(`
      INSERT INTO files (name, type, uploaded_by, stored_name, size)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = stmt.run(name, type, uploaded_by, stored_name, size);
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find a file record by its primary key ID.
   * @param {number} id
   * @returns {Object|null}
   */
  static findById(id) {
    const stmt = db.prepare(`
      SELECT id, name, type, upload_at, uploaded_by, stored_name, size
      FROM files
      WHERE id = ?
    `);
    return stmt.get(id) || null;
  }

  /**
   * Find a file by ID ensuring it belongs to the given user.
   * Enforces multi-tenant ownership at the database query level.
   * @param {number} id
   * @param {number} userId
   * @returns {Object|null}
   */
  static findByIdAndUser(id, userId) {
    const stmt = db.prepare(`
      SELECT id, name, type, upload_at, uploaded_by, stored_name, size
      FROM files
      WHERE id = ? AND uploaded_by = ?
    `);
    return stmt.get(id, userId) || null;
  }

  /**
   * Retrieve all files belonging to a specific user with pagination.
   * @param {number} userId
   * @param {Object} pagination - { limit, offset }
   * @returns {Array<Object>}
   */
  static findAllByUser(userId, { limit = 10, offset = 0 } = {}) {
    const stmt = db.prepare(`
      SELECT id, name, type, upload_at, uploaded_by, stored_name, size
      FROM files
      WHERE uploaded_by = ?
      ORDER BY upload_at DESC
      LIMIT ? OFFSET ?
    `);
    return stmt.all(userId, limit, offset);
  }

  /**
   * Count total number of files owned by a user (for pagination metadata).
   * @param {number} userId
   * @returns {number}
   */
  static countByUser(userId) {
    const stmt = db.prepare(`
      SELECT COUNT(*) as total
      FROM files
      WHERE uploaded_by = ?
    `);
    const result = stmt.get(userId);
    return result ? result.total : 0;
  }

  /**
   * Update the user-facing name of a file.
   * Prevents modifying stored_name, size, type, or uploaded_by.
   * @param {number} id
   * @param {number} userId
   * @param {string} newName
   * @returns {Object|null} Updated file record
   */
  static updateName(id, userId, newName) {
    const stmt = db.prepare(`
      UPDATE files
      SET name = ?
      WHERE id = ? AND uploaded_by = ?
    `);
    const result = stmt.run(newName, id, userId);
    if (result.changes === 0) {
      return null;
    }
    return this.findByIdAndUser(id, userId);
  }

  /**
   * Delete a file database record by ID and user ID.
   * @param {number} id
   * @param {number} userId
   * @returns {boolean} True if a row was deleted, false otherwise
   */
  static delete(id, userId) {
    const stmt = db.prepare(`
      DELETE FROM files
      WHERE id = ? AND uploaded_by = ?
    `);
    const result = stmt.run(id, userId);
    return result.changes > 0;
  }
}

module.exports = FileModel;
