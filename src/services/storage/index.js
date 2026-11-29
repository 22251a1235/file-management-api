const LocalStorageDriver = require('./LocalStorageDriver');
const S3StorageDriver = require('./S3StorageDriver');
const logger = require('../../config/logger');

/**
 * Storage Driver Factory
 * Returns either LocalStorageDriver or S3StorageDriver depending on STORAGE_DRIVER env variable.
 */
function createStorageDriver() {
  const driverType = (process.env.STORAGE_DRIVER || 'disk').toLowerCase();

  if (driverType === 's3') {
    logger.info('Storage Driver: Initializing AWS S3 / LocalStack driver.');
    return new S3StorageDriver();
  }

  logger.info('Storage Driver: Initializing Local Disk driver.');
  return new LocalStorageDriver();
}

const storageDriver = createStorageDriver();

module.exports = storageDriver;
