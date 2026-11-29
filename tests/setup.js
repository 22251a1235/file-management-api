const path = require('path');
const fs = require('fs');

// Set isolated test environment variables before requiring any app modules
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_super_secret_jwt_key_987654321';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DB_PATH = './data/test_database.sqlite';
process.env.UPLOAD_DIR = './storage/test_storage';
process.env.MAX_FILE_SIZE_MB = '1'; // 1 MB limit for fast oversized file testing
process.env.ALLOWED_MIME_TYPES = 'image/jpeg,image/png,image/gif,application/pdf,text/plain,application/json';

const { db, initDatabase } = require('../src/config/db');

// Ensure isolated test directories exist
const testStorageDir = path.resolve(process.env.UPLOAD_DIR);
if (!fs.existsSync(testStorageDir)) {
  fs.mkdirSync(testStorageDir, { recursive: true });
}

beforeAll(() => {
  // Fresh initialization of tables
  initDatabase();
});

afterAll(() => {
  // 1. Close SQLite DB handle cleanly
  try {
    db.close();
  } catch (err) {
    // Ignore already closed
  }

  // 2. Remove test SQLite database files
  const testDbPath = path.resolve(process.env.DB_PATH);
  const filesToDelete = [
    testDbPath,
    `${testDbPath}-wal`,
    `${testDbPath}-shm`,
  ];
  filesToDelete.forEach((f) => {
    if (fs.existsSync(f)) {
      try {
        fs.unlinkSync(f);
      } catch (e) {}
    }
  });

  // 3. Remove test storage directory
  if (fs.existsSync(testStorageDir)) {
    try {
      fs.rmSync(testStorageDir, { recursive: true, force: true });
    } catch (e) {}
  }
});
