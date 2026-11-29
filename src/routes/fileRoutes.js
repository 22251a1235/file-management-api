const express = require('express');
const FileController = require('../controllers/fileController');
const authenticate = require('../middleware/authMiddleware');
const { uploadSingleFile } = require('../middleware/uploadMiddleware');
const { validateBody, validateQuery, validateParams } = require('../middleware/validate');
const {
  updateFileSchema,
  paginationSchema,
  fileIdParamSchema,
} = require('../validators/fileValidator');

const router = express.Router();

// Enforce JWT authentication on ALL file endpoints
router.use(authenticate);

/**
 * @route   POST /api/files/upload
 * @desc    Upload a single file (multipart/form-data)
 * @access  Private
 */
router.post('/upload', uploadSingleFile, FileController.upload);

/**
 * @route   GET /api/files
 * @desc    Retrieve all files belonging to authenticated user with pagination (?page=1&limit=10)
 * @access  Private
 */
router.get('/', validateQuery(paginationSchema), FileController.getAll);

/**
 * @route   GET /api/files/:id
 * @desc    Retrieve metadata for a specific file owned by authenticated user
 * @access  Private
 */
router.get('/:id', validateParams(fileIdParamSchema), FileController.getById);

/**
 * @route   GET /api/files/:id/download
 * @desc    Download the physical file
 * @access  Private
 */
router.get('/:id/download', validateParams(fileIdParamSchema), FileController.download);

/**
 * @route   PUT /api/files/:id
 * @desc    Update file display name
 * @access  Private
 */
router.put(
  '/:id',
  validateParams(fileIdParamSchema),
  validateBody(updateFileSchema),
  FileController.update
);

/**
 * @route   DELETE /api/files/:id
 * @desc    Delete a file from disk and database
 * @access  Private
 */
router.delete('/:id', validateParams(fileIdParamSchema), FileController.delete);

module.exports = router;
