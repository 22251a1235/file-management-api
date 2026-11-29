const fs = require('fs');
const path = require('path');
const FileModel = require('../models/fileModel');
const logger = require('../config/logger');

/**
 * File Service
 * Coordinates business logic, database metadata persistence, disk operations, and ownership verification.
 */
class FileService {
  /**
   * Resolve absolute storage path for a stored filename.
   */
  static getStoragePath(storedName) {
    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './storage');
    return path.join(uploadDir, storedName);
  }

  /**
   * Save uploaded file metadata to the database with transactional disk cleanup.
   */
  static saveFileMetadata(user, file) {
    if (!file) {
      const error = new Error('No file provided for upload.');
      error.statusCode = 400;
      error.code = 'FILE_REQUIRED';
      throw error;
    }

    try {
      const fileRecord = FileModel.create({
        name: file.originalname,
        type: file.mimetype,
        uploaded_by: user.id,
        stored_name: file.filename,
        size: file.size,
      });

      logger.info(`File uploaded successfully: "${fileRecord.name}" (ID: ${fileRecord.id}) by user ID ${user.id}`, {
        fileId: fileRecord.id,
        userId: user.id,
        size: fileRecord.size,
        storedName: fileRecord.stored_name,
      });

      return fileRecord;
    } catch (error) {
      // Transactional cleanup: remove physical file from disk on DB failure
      if (file.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
          console.warn(`Cleaned up orphaned file: ${file.path}`);
        } catch (unlinkErr) {
          console.error(`Failed to clean up orphaned file at ${file.path}:`, unlinkErr);
        }
      }
      throw error;
    }
  }

  /**
   * Retrieve all files belonging to a user with pagination.
   *
   * @param {number} userId - Authenticated user's ID
   * @param {Object} query - { page, limit }
   * @returns {Object} { files, pagination }
   */
  static getUserFiles(userId, { page = 1, limit = 10 } = {}) {
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (parsedPage - 1) * parsedLimit;

    const files = FileModel.findAllByUser(userId, { limit: parsedLimit, offset });
    const total = FileModel.countByUser(userId);
    const totalPages = Math.ceil(total / parsedLimit);

    return {
      files,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages,
        hasNextPage: parsedPage < totalPages,
        hasPrevPage: parsedPage > 1,
      },
    };
  }

  /**
   * Retrieve a single file's metadata, enforcing user ownership.
   *
   * @param {number} fileId - ID of the file
   * @param {number} userId - ID of the authenticated user
   * @returns {Object} File metadata
   */
  static getFileById(fileId, userId) {
    const file = FileModel.findByIdAndUser(fileId, userId);
    if (!file) {
      const error = new Error('File not found or you do not have permission to access it.');
      error.statusCode = 404;
      error.code = 'FILE_NOT_FOUND';
      throw error;
    }
    return file;
  }

  /**
   * Retrieve file metadata and verify physical disk file existence for download.
   *
   * @param {number} fileId - ID of the file
   * @param {number} userId - ID of the authenticated user
   * @returns {Object} { file, filePath }
   */
  static getFileForDownload(fileId, userId) {
    const file = this.getFileById(fileId, userId);
    const filePath = this.getStoragePath(file.stored_name);

    if (!fs.existsSync(filePath)) {
      const error = new Error('The physical file was not found on the server storage.');
      error.statusCode = 404;
      error.code = 'FILE_MISSING_ON_DISK';
      throw error;
    }

    return { file, filePath };
  }

  /**
   * Update file display name, enforcing ownership and preventing tampering with storage metadata.
   *
   * @param {number} fileId - ID of the file
   * @param {number} userId - ID of the authenticated user
   * @param {string} newName - New original display name (e.g. "updated_report.pdf")
   * @returns {Object} Updated file record
   */
  static updateFileName(fileId, userId, newName) {
    if (!newName || typeof newName !== 'string' || newName.trim().length === 0) {
      const error = new Error('A valid file name must be provided.');
      error.statusCode = 400;
      error.code = 'INVALID_NAME';
      throw error;
    }

    // Verify file exists and belongs to user first
    this.getFileById(fileId, userId);

    const updated = FileModel.updateName(fileId, userId, newName.trim());
    return updated;
  }

  /**
   * Delete a file: removes physical file from disk and deletes DB record.
   * Handles cases where physical file was already missing gracefully.
   *
   * @param {number} fileId - ID of the file
   * @param {number} userId - ID of the authenticated user
   * @returns {Object} Deleted file summary
   */
  static deleteFile(fileId, userId) {
    const file = this.getFileById(fileId, userId);
    const filePath = this.getStoragePath(file.stored_name);

    // 1. Delete physical file from disk if it exists
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.warn(`Could not delete physical file at ${filePath}:`, err.message);
      }
    } else {
      console.warn(`Physical file ${file.stored_name} was already missing from disk during deletion.`);
    }

    // 2. Delete database record
    FileModel.delete(fileId, userId);

    logger.info(`File deleted: "${file.name}" (ID: ${file.id}) by user ID ${userId}`, {
      fileId: file.id,
      userId,
      storedName: file.stored_name,
    });

    return {
      id: file.id,
      name: file.name,
      message: 'File deleted successfully from storage and database.',
    };
  }
}

module.exports = FileService;
