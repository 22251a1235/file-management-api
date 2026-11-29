const fs = require('fs');
const path = require('path');

/**
 * Local Disk Storage Driver
 * Stores and manages files on the local filesystem in the storage/ directory.
 */
class LocalStorageDriver {
  constructor() {
    this.uploadDir = path.resolve(process.env.UPLOAD_DIR || './storage');
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  /**
   * Resolve absolute path on disk for a stored file.
   */
  getFilePath(storedName) {
    return path.join(this.uploadDir, storedName);
  }

  /**
   * Handle saving file to local disk (Multer diskStorage handles the initial write).
   */
  async save(file) {
    return {
      storedName: file.filename,
      size: file.size,
      path: file.path,
    };
  }

  /**
   * Check if file exists on disk.
   */
  async exists(storedName) {
    return fs.existsSync(this.getFilePath(storedName));
  }

  /**
   * Get readable stream for downloading.
   */
  async getStream(storedName) {
    const filePath = this.getFilePath(storedName);
    if (!fs.existsSync(filePath)) {
      throw new Error(`File '${storedName}' not found on local disk.`);
    }
    return fs.createReadStream(filePath);
  }

  /**
   * Delete physical file from disk.
   */
  async delete(storedName) {
    const filePath = this.getFilePath(storedName);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        return true;
      } catch (err) {
        console.warn(`LocalStorageDriver: Could not delete ${filePath}:`, err.message);
        return false;
      }
    }
    return false;
  }
}

module.exports = LocalStorageDriver;
