const FileService = require('../services/fileService');

/**
 * File Controller
 * Handles HTTP requests for file upload, listing, retrieval, download, update, and deletion.
 */
class FileController {
  /**
   * Upload a single file: POST /api/files/upload
   */
  static async upload(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded. Please select a file under the form field "file".',
          error: 'FILE_MISSING',
        });
      }

      const fileRecord = FileService.saveFileMetadata(req.user, req.file);

      return res.status(201).json({
        success: true,
        message: 'File uploaded successfully.',
        data: {
          file: fileRecord,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all files for the authenticated user with pagination: GET /api/files?page=1&limit=10
   */
  static async getAll(req, res, next) {
    try {
      const { page, limit } = req.query;
      const result = FileService.getUserFiles(req.user.id, { page, limit });

      return res.status(200).json({
        success: true,
        message: 'Files retrieved successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get a single file's metadata: GET /api/files/:id
   */
  static async getById(req, res, next) {
    try {
      const fileId = parseInt(req.params.id, 10);
      if (isNaN(fileId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file ID format. ID must be an integer.',
          error: 'INVALID_ID',
        });
      }

      const file = FileService.getFileById(fileId, req.user.id);

      return res.status(200).json({
        success: true,
        message: 'File metadata retrieved successfully.',
        data: {
          file,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Download a file: GET /api/files/:id/download
   * Streams the physical file to the client with Content-Disposition header.
   */
  static async download(req, res, next) {
    try {
      const fileId = parseInt(req.params.id, 10);
      if (isNaN(fileId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file ID format. ID must be an integer.',
          error: 'INVALID_ID',
        });
      }

      const { file, filePath } = FileService.getFileForDownload(fileId, req.user.id);

      // res.download() automatically sets Content-Disposition and Content-Type headers
      // and streams the file using fs.createReadStream
      res.download(filePath, file.name, (err) => {
        if (err && !res.headersSent) {
          next(err);
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update file name: PUT /api/files/:id
   */
  static async update(req, res, next) {
    try {
      const fileId = parseInt(req.params.id, 10);
      if (isNaN(fileId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file ID format. ID must be an integer.',
          error: 'INVALID_ID',
        });
      }

      const { name } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid "name" field in the request body.',
          error: 'MISSING_NAME',
        });
      }

      const updatedFile = FileService.updateFileName(fileId, req.user.id, name);

      return res.status(200).json({
        success: true,
        message: 'File metadata updated successfully.',
        data: {
          file: updatedFile,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete a file: DELETE /api/files/:id
   */
  static async delete(req, res, next) {
    try {
      const fileId = parseInt(req.params.id, 10);
      if (isNaN(fileId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file ID format. ID must be an integer.',
          error: 'INVALID_ID',
        });
      }

      const result = FileService.deleteFile(fileId, req.user.id);

      return res.status(200).json({
        success: true,
        message: 'File deleted successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = FileController;
