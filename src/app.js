const express = require('express');
const cors = require('cors');
const path = require('path');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const fileRoutes = require('./routes/fileRoutes');

const app = express();

// 1. HTTP Request Logging Middleware (Tracks latency, status, IP)
app.use(requestLogger);

// 2. Core Body Parsers & CORS
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Serve Frontend Web Portal (UI)
app.use(express.static(path.join(__dirname, '../public')));

// 4. API Welcome Route (for API client JSON checks)
app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to File Management REST API',
    version: '1.0.0',
    documentation: '/api/docs',
  });
});

// 5. Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    uptime: `${Math.floor(process.uptime())}s`,
    timestamp: new Date().toISOString(),
  });
});

// 6. Application API Routes
app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);

// 7. 404 Route Handler for undefined endpoints
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
    error: 'ROUTE_NOT_FOUND',
  });
});

// 8. Centralized Global Error Handler with Winston Logging
app.use(errorHandler);

module.exports = app;
