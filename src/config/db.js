const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
require('dotenv').config();

const dbPath = path.resolve(process.env.DB_PATH || './data/database.sqlite');

// Ensure database directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize SQLite database instance
const db = new Database(dbPath, {
  verbose: process.env.NODE_ENV === 'development' ? console.log : null,
});

// Enable SQLite Foreign Key Constraints (disabled by default in SQLite)
db.pragma('foreign_keys = ON');

// Enable Write-Ahead Logging (WAL) for improved concurrency and performance
db.pragma('journal_mode = WAL');

/**
 * Initialize Database Tables
 * Creates 'users' and 'files' tables if they don't already exist.
 */
function initDatabase() {
  const createUsersTable = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createFilesTable = `
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      upload_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      uploaded_by INTEGER NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      size INTEGER NOT NULL,
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  // Create indexes for faster queries
  const createIndexes = `
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_files_uploaded_by ON files(uploaded_by);
  `;

  db.exec(createUsersTable);
  db.exec(createFilesTable);
  db.exec(createIndexes);

  console.log('Database tables and indexes initialized successfully.');
}

// Automatically initialize schema on module load
initDatabase();

module.exports = {
  db,
  initDatabase,
};
