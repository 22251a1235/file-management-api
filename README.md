# File Management REST API using Node.js & Express

A production-grade, secure, multi-tenant File Management REST API built with Node.js, Express.js, SQLite (`better-sqlite3`), Multer, and JSON Web Tokens (JWT).

---

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Architecture – Layered MVC](#3-architecture--layered-mvc)
4. [How Node.js Works: Request-Response Lifecycle](#4-how-nodejs-works-request-response-lifecycle)
5. [API Documentation](#5-api-documentation)
6. [Postman Collection & Usage Guide](#6-postman-collection--usage-guide)
7. [Installation & Getting Started](#7-installation--getting-started)
8. [Automated Testing & Verification](#8-automated-testing--verification)
9. [Error Handling & Production Logging](#9-error-handling--production-logging)

---

## 1. Project Overview

This backend REST API enables authenticated users to:
- Register and securely authenticate using bcrypt password hashing and JSON Web Tokens (JWT).
- Upload files (`multipart/form-data`) up to 10 MB with automated MIME type checking.
- Store files under collision-proof unique names while preserving original names in a relational SQLite database.
- Stream file downloads directly from local disk storage.
- Update file metadata with ownership safeguards.
- Safely delete files from both disk storage and database records.
- Retrieve paginated file listings with metadata.

---

## 2. Technology Stack

| Technology | Purpose | Implementation Detail |
|---|---|---|
| **Node.js** | Backend Runtime | Non-blocking, event-driven JavaScript engine (v18+) |
| **Express.js** | Web Framework | Routing, middleware pipeline, REST API structure |
| **SQLite / better-sqlite3** | Relational Database | High-performance synchronous SQLite with WAL mode & foreign keys enabled |
| **Multer** | Multipart File Parser | Disk storage engine, MIME filter, file size limits |
| **JSON Web Tokens (JWT)** | Authentication | Stateless authentication using HMAC SHA256 (`jsonwebtoken`) |
| **bcryptjs** | Password Hashing | 10-round salted one-way password hashing |
| **Joi** | Schema Validation | Request body, query, and parameter schema validation |
| **Winston** | Production Logging | Structured JSON logging to `combined.log` and `error.log` |
| **Jest & Supertest** | Automated Testing | 24 automated integration test cases in an isolated test environment |
| **Postman** | API Client | Exportable collection with automated token propagation |

---

## 3. Architecture – Layered MVC

The codebase adheres strictly to the **Separation of Concerns** principle:

```
file-management-api/
├── data/                                # SQLite database files (.sqlite)
├── logs/                                # Winston persistent logs (combined.log, error.log)
├── postman/                             # Exportable Postman Collection v2.1.0
│   └── File_Management_API.postman_collection.json
├── src/
│   ├── config/
│   │   ├── db.js                        # SQLite connection, WAL mode & table initialization
│   │   └── logger.js                    # Winston loggers and file transports
│   ├── controllers/
│   │   ├── authController.js            # HTTP handlers for register, login, profile
│   │   └── fileController.js            # HTTP handlers for upload, list, download, update, delete
│   ├── middleware/
│   │   ├── authMiddleware.js            # JWT Bearer token verification
│   │   ├── errorHandler.js              # Centralized global error handler
│   │   ├── requestLogger.js             # HTTP request latency & status logger
│   │   ├── uploadMiddleware.js          # Multer storage, MIME filter, and size limits
│   │   └── validate.js                  # Reusable Joi validation middleware
│   ├── models/
│   │   ├── fileModel.js                 # Prepared SQL queries for 'files' table
│   │   └── userModel.js                 # Prepared SQL queries for 'users' table
│   ├── routes/
│   │   ├── authRoutes.js                # /api/auth routes
│   │   └── fileRoutes.js                # /api/files routes
│   ├── services/
│   │   ├── authService.js               # Business logic for auth, hashing, and tokens
│   │   └── fileService.js               # Business logic for files, disk operations, and ownership
│   ├── utils/
│   │   ├── AppError.js                  # Custom operational error class
│   │   ├── verifyAuth.js                # Standalone auth verification script
│   │   ├── verifyCrud.js                # Standalone CRUD verification script
│   │   ├── verifyDb.js                  # Standalone database verification script
│   │   ├── verifyUpload.js              # Standalone upload verification script
│   │   └── verifyValidationAndLogging.js# Standalone validation & logging script
│   ├── validators/
│   │   ├── authValidator.js             # Joi schemas for registration and login
│   │   └── fileValidator.js             # Joi schemas for rename, pagination, and file IDs
│   ├── app.js                           # Express application configuration & pipeline
│   └── server.js                        # HTTP server listener & graceful shutdown
├── storage/                             # Uploaded physical files directory
├── tests/
│   ├── auth.test.js                     # Jest integration tests for authentication
│   ├── file.test.js                     # Jest integration tests for file management
│   └── setup.js                         # Test environment isolation & cleanup hooks
├── .env                                 # Environment variables (git-ignored)
├── .env.example                         # Example environment variables template
├── .gitignore                           # Git ignore rules
├── jest.config.js                       # Jest test runner configuration
├── package.json                         # Project dependencies and npm scripts
└── README.md                            # Complete documentation
```

### Folder Responsibilities:
- **`models/`**: Executes parameterized SQL statements via `better-sqlite3`. Contains zero HTTP or business logic.
- **`services/`**: Holds core business logic (e.g. hashing passwords, calculating pagination offsets, coordinating disk writes with database records).
- **`controllers/`**: Extracts HTTP parameters (`req.body`, `req.params`, `req.query`, `req.file`), calls the appropriate service, and returns structured JSON.
- **`middleware/`**: Reusable intercepts executing in order: request logging -> CORS -> body parsing -> validation -> authentication -> file streaming -> error handling.
- **`validators/`**: Declarative Joi schema definitions ensuring malformed data never enters controllers.

---

## 4. How Node.js Works: Request-Response Lifecycle

Understanding Node's internals is crucial for high-performance backend architecture.

### 4.1 The 9 Steps of the Request Lifecycle (File Upload Example)

1. **Client Sends Request**: The client (browser/Postman) initiates a TCP handshake and sends an HTTP `POST /api/files/upload` request with `Content-Type: multipart/form-data` and `Authorization: Bearer <token>`.
2. **Node HTTP Server Receives Request**: The Node.js native `http` server module (`server.js`) accepts the incoming TCP socket stream and emits a `'request'` event containing the `(req, res)` stream objects.
3. **Express Pipeline Activation**: Express receives the request in `src/app.js` and begins routing it through middleware registered via `app.use()`.
4. **Global Middleware Execution**:
   - `requestLogger`: Records the incoming HTTP method, URL, and start timestamp.
   - `cors`: Adds CORS response headers (`Access-Control-Allow-Origin: *`).
   - `express.json()` and `express.urlencoded()` parse standard bodies.
5. **Route Resolution**: Express matches the path `/api/files/upload` to the router defined in `src/routes/fileRoutes.js`.
6. **Authentication & Stream Middleware**:
   - `authenticate`: Reads `req.headers.authorization`, validates the Bearer token with `jwt.verify()`, queries SQLite to confirm the user exists, and attaches `req.user`.
   - `uploadSingleFile` (Multer): Consumes the multipart stream chunk-by-chunk, applies the MIME type filter (`ALLOWED_MIME_TYPES`), enforces the size limit (10 MB), writes the file to `storage/` with a collision-free filename, and populates `req.file`.
7. **Controller Processing**: `FileController.upload` verifies `req.file` exists and delegates execution to `FileService.saveFileMetadata(req.user, req.file)`.
8. **Asynchronous I/O via Libuv & SQLite**:
   - `FileService` executes parameterized SQL through `FileModel.create(...)`.
   - If database insertion fails, transactional cleanup unlinks the physical file from disk using `fs.unlinkSync()`.
9. **Response Serialization**: The controller sends `res.status(201).json({ success: true, data: { file } })`. Express serializes the payload, sets `Content-Type: application/json`, flushes the TCP socket, and `requestLogger` logs the finished response duration.

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client (Postman / Browser)
    participant Server as HTTP Server (server.js)
    participant Express as Express Pipeline (app.js)
    participant Logger as Request Logger
    participant Auth as Auth Middleware
    participant Multer as Multer Engine
    participant Controller as File Controller
    participant Service as File Service
    participant DB as SQLite DB
    participant Disk as File Storage

    Client->>Server: HTTP POST /api/files/upload (Bearer Token + Multipart)
    Server->>Express: Emits 'request' (req, res)
    Express->>Logger: Starts latency timer
    Logger->>Auth: Verifies Authorization Header
    alt Missing / Invalid Token
        Auth-->>Client: 401 Unauthorized
    else Valid Token
        Auth->>Multer: Parses Multipart Stream
        alt File Too Large / Bad Type
            Multer-->>Client: 400 Bad Request
        else Valid File
            Multer->>Disk: Streams bytes to storage/
            Disk-->>Multer: Saved as unique filename
            Multer->>Controller: req.file and req.user ready
            Controller->>Service: saveFileMetadata(user, file)
            Service->>DB: INSERT INTO files (...)
            DB-->>Service: Row inserted (ID: 1)
            Service-->>Controller: Returns file record
            Controller-->>Client: 201 Created (JSON metadata)
            Client->>Logger: Logs status & duration (e.g. 201 Created - 45ms)
        end
    end
```

### 4.2 Key Node.js Architectural Components

- **Call Stack**: Executes synchronous JavaScript instructions (LIFO).
- **Event Loop**: Monitors the Call Stack and moves ready callbacks from the Event Queue to the Call Stack.
- **Event Queue (Callback Queue)**: Holds completed asynchronous callbacks (I/O, timer events) waiting to be executed.
- **Non-Blocking I/O & Libuv**: Asynchronous tasks (disk reads/writes, network lookups) are handed off to the C++ Libuv thread pool, freeing the main thread to serve other clients without waiting.
- **Promises and `async`/`await`**: Syntactic sugar over Promises that prevents "callback hell" and enables structured `try...catch` error handling.

---

## 5. API Documentation

### Base URL: `http://localhost:3000`

---

### 5.1 Authentication Endpoints

#### 1. Register User
- **Method**: `POST`
- **URL**: `/api/auth/register`
- **Auth**: Public
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "username": "student_developer",
    "email": "student@example.com",
    "password": "Password123!"
  }
  ```
- **Success Response (`201 Created`)**:
  ```json
  {
    "success": true,
    "message": "User registered successfully.",
    "data": {
      "user": {
        "id": 1,
        "username": "student_developer",
        "email": "student@example.com",
        "created_at": "2026-11-22 10:15:00"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid email, short password, or missing fields.
  - `409 Conflict` (`USER_ALREADY_EXISTS`): Username or email already registered.

---

#### 2. User Login
- **Method**: `POST`
- **URL**: `/api/auth/login`
- **Auth**: Public
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "identifier": "student@example.com",
    "password": "Password123!"
  }
  ```
  *(Accepts either email address or username in `identifier`)*
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Login successful.",
    "data": {
      "user": {
        "id": 1,
        "username": "student_developer",
        "email": "student@example.com",
        "created_at": "2026-11-22 10:15:00"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`INVALID_CREDENTIALS`): Wrong password or user not found.

---

#### 3. Get User Profile
- **Method**: `GET`
- **URL**: `/api/auth/profile`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "User profile retrieved successfully.",
    "data": {
      "user": {
        "id": 1,
        "username": "student_developer",
        "email": "student@example.com",
        "created_at": "2026-11-22 10:15:00"
      }
    }
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`UNAUTHORIZED` / `INVALID_TOKEN` / `TOKEN_EXPIRED`).

---

### 5.2 File Management Endpoints

#### 4. Upload File
- **Method**: `POST`
- **URL**: `/api/files/upload`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Headers**: `Content-Type: multipart/form-data`
- **Body**: `form-data` with key `file` (Type: `File`)
- **Success Response (`201 Created`)**:
  ```json
  {
    "success": true,
    "message": "File uploaded successfully.",
    "data": {
      "file": {
        "id": 1,
        "name": "project_report.pdf",
        "type": "application/pdf",
        "upload_at": "2026-11-22 10:30:00",
        "uploaded_by": 1,
        "stored_name": "1795348297623-e5c2192f5533.pdf",
        "size": 154200
      }
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request` (`FILE_MISSING`): No file provided under key `file`.
  - `400 Bad Request` (`UNSUPPORTED_FILE_TYPE`): File MIME type is not allowed.
  - `400 Bad Request` (`FILE_TOO_LARGE`): File exceeds 10 MB limit.

---

#### 5. List Files (Paginated)
- **Method**: `GET`
- **URL**: `/api/files?page=1&limit=10`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Query Parameters**:
  - `page` (optional, default: 1, min: 1)
  - `limit` (optional, default: 10, min: 1, max: 100)
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Files retrieved successfully.",
    "data": {
      "files": [
        {
          "id": 1,
          "name": "project_report.pdf",
          "type": "application/pdf",
          "upload_at": "2026-11-22 10:30:00",
          "uploaded_by": 1,
          "stored_name": "1795348297623-e5c2192f5533.pdf",
          "size": 154200
        }
      ],
      "pagination": {
        "total": 1,
        "page": 1,
        "limit": 10,
        "totalPages": 1,
        "hasNextPage": false,
        "hasPrevPage": false
      }
    }
  }
  ```

---

#### 6. Get File Metadata by ID
- **Method**: `GET`
- **URL**: `/api/files/:id`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Route Parameters**: `id` (integer)
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "File metadata retrieved successfully.",
    "data": {
      "file": {
        "id": 1,
        "name": "project_report.pdf",
        "type": "application/pdf",
        "upload_at": "2026-11-22 10:30:00",
        "uploaded_by": 1,
        "stored_name": "1795348297623-e5c2192f5533.pdf",
        "size": 154200
      }
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request` (`VALIDATION_ERROR`): File ID is not a positive integer.
  - `404 Not Found` (`FILE_NOT_FOUND`): File does not exist or belongs to another user.

---

#### 7. Download File
- **Method**: `GET`
- **URL**: `/api/files/:id/download`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Success Response (`200 OK`)**:
  - Headers:
    - `Content-Type: <mime_type>`
    - `Content-Disposition: attachment; filename="project_report.pdf"`
  - Body: Raw binary byte stream of the file.
- **Error Responses**:
  - `404 Not Found` (`FILE_NOT_FOUND` / `FILE_MISSING_ON_DISK`).

---

#### 8. Rename File
- **Method**: `PUT`
- **URL**: `/api/files/:id`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "name": "final_quarterly_report.pdf"
  }
  ```
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "File metadata updated successfully.",
    "data": {
      "file": {
        "id": 1,
        "name": "final_quarterly_report.pdf",
        "type": "application/pdf",
        "upload_at": "2026-11-22 10:30:00",
        "uploaded_by": 1,
        "stored_name": "1795348297623-e5c2192f5533.pdf",
        "size": 154200
      }
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request` (`VALIDATION_ERROR`): Empty or invalid name string.
  - `404 Not Found` (`FILE_NOT_FOUND`): File does not exist or belongs to another user.

---

#### 9. Delete File
- **Method**: `DELETE`
- **URL**: `/api/files/:id`
- **Auth**: Private (Requires `Authorization: Bearer <token>`)
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "File deleted successfully.",
    "data": {
      "id": 1,
      "name": "final_quarterly_report.pdf",
      "message": "File deleted successfully from storage and database."
    }
  }
  ```
- **Error Responses**:
  - `404 Not Found` (`FILE_NOT_FOUND`): File does not exist or belongs to another user.

---

## 6. Postman Collection & Usage Guide

We provide a complete, ready-to-import Postman collection located at:
`postman/File_Management_API.postman_collection.json`

### Automatic JWT Token Chaining
When you run **Register User** or **Login User** in Postman:
A built-in test script automatically captures the token from the response:
```javascript
pm.collectionVariables.set("token", pm.response.json().data.token);
```
All subsequent file requests automatically use `{{token}}` in their `Authorization: Bearer {{token}}` headers without requiring any manual copy-pasting!

### How to Import and Use:
1. Open Postman.
2. Click **Import** (top left).
3. Select the file: `postman/File_Management_API.postman_collection.json`.
4. Ensure your server is running (`npm run dev`).
5. Run requests in folder order: **1. Authentication** -> **2. File Operations**.
6. For **Upload File**: Open the **Body** tab, click **Select Files** next to the `file` key, and pick a document from your computer!
7. For **Download File**: Click the arrow next to the blue **Send** button and choose **"Send and Download"**.

---

## 7. Installation & Getting Started

### Prerequisites (Windows 10/11)
- Node.js v18 or higher (`node -v`)
- npm v9 or higher (`npm -v`)

### Step 1: Open Project Terminal
In PowerShell:
```powershell
Set-Location "C:\Users\shiva\.gemini\antigravity\scratch\file-management-api"
```

### Step 2: Install Dependencies
```powershell
npm install
```

### Step 3: Configure Environment Variables
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```

### Step 4: Run the Development Server
```powershell
npm run dev
```

---

## 8. Automated Testing & Verification

### Run the Full Jest Test Suite (24 Test Cases)
```powershell
npm test
```

### Run Standalone Milestone Verifiers
You can verify each system component individually:
```powershell
npm run db:verify     # Tests SQLite schemas, PRAGMAs, and CASCADE deletes
npm run auth:verify   # Tests bcrypt hashing, JWT issuance, and login guards
npm run upload:verify # Tests Multer stream uploads, size limits, and disk writes
npm run crud:verify   # Tests pagination, download streaming, and IDOR isolation
npm run log:verify    # Tests Joi validation and Winston log persistence
```

---

## 9. Error Handling & Production Logging

### Centralized Error Response Format
All errors return uniform JSON:
```json
{
  "success": false,
  "message": "File not found or you do not have permission to access it.",
  "error": "FILE_NOT_FOUND"
}
```

### Log Files:
- [logs/combined.log](file:///C:/Users/shiva/.gemini/antigravity/scratch/file-management-api/logs/combined.log): Records all requests, latency in ms, IP addresses, and operational events.
- [logs/error.log](file:///C:/Users/shiva/.gemini/antigravity/scratch/file-management-api/logs/error.log): Dedicated file tracking server errors and security alerts.
