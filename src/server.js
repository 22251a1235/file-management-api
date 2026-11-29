require('dotenv').config();
const app = require('./app');
const { db } = require('./config/db');

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

const server = app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`  File Management API Server Running`);
  console.log(`  Mode:        ${NODE_ENV}`);
  console.log(`  Port:        ${PORT}`);
  console.log(`  Database:    Connected (${process.env.DB_PATH || './data/database.sqlite'})`);
  console.log(`  Health:      http://localhost:${PORT}/api/health`);
  console.log(`===============================================`);
});

// Handle graceful shutdown
const shutdown = (signal) => {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('HTTP server closed.');
    try {
      db.close();
      console.log('Database connection closed.');
    } catch (err) {
      console.error('Error closing database:', err.message);
    }
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
