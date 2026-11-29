const path = require('path');
const fs = require('fs');
require('dotenv').config();

const dbPath = path.resolve(process.env.DB_PATH || './data/database.sqlite');

// Ensure database directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let db;

try {
  // 1. Try loading better-sqlite3 (standard for Node LTS versions with prebuilds)
  const Database = require('better-sqlite3');
  db = new Database(dbPath, {
    verbose: process.env.NODE_ENV === 'development' ? console.log : null,
  });
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
} catch (err) {
  // 2. Fallback to Node.js built-in native SQLite engine (available in Node v22+ and v26)
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  // Polyfill pragma method for API compatibility
  db.pragma = (pragmaStr) => db.exec(`PRAGMA ${pragmaStr};`);
  console.log('Notice: Using Node.js native built-in SQLite engine (node:sqlite).');
}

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
