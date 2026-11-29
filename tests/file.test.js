const request = require('supertest');
const path = require('path');
const fs = require('fs');
const app = require('../src/app');
const AuthService = require('../src/services/authService');
const FileModel = require('../src/models/fileModel');

describe('File Management API Tests', () => {
  let aliceToken = '';
  let aliceUser = null;
  let bobToken = '';
  let bobUser = null;

  const tempTestDir = path.resolve(__dirname, 'temp_files');
  const validFilePath = path.join(tempTestDir, 'valid_document.txt');
  const unsupportedFilePath = path.join(tempTestDir, 'malicious_script.exe');
  const oversizedFilePath = path.join(tempTestDir, 'huge_file.txt');

  let uploadedFileId = null;
  let uploadedStoredName = null;

  beforeAll(async () => {
    // 1. Ensure temp testing directory exists
    if (!fs.existsSync(tempTestDir)) {
      fs.mkdirSync(tempTestDir, { recursive: true });
    }

    // 2. Create small valid file (~100 bytes)
    fs.writeFileSync(validFilePath, 'This is a valid test file uploaded by user Alice.');

    // 3. Create unsupported file (.exe)
    fs.writeFileSync(unsupportedFilePath, 'MZ dummy executable binary data');

    // 4. Create oversized file (> 1 MB, e.g. 1.2 MB)
    const largeBuffer = Buffer.alloc(1.2 * 1024 * 1024, 'A');
    fs.writeFileSync(oversizedFilePath, largeBuffer);

    // 5. Register Alice (Owner) and Bob (Unauthorized third party)
    const aliceRes = await AuthService.register({
      username: `alice_test_${Date.now()}`,
      email: `alice_${Date.now()}@example.com`,
      password: 'AlicePassword123!',
    });
    aliceUser = aliceRes.user;
    aliceToken = aliceRes.token;

    const bobRes = await AuthService.register({
      username: `bob_test_${Date.now()}`,
      email: `bob_${Date.now()}@example.com`,
      password: 'BobPassword123!',
    });
    bobUser = bobRes.user;
    bobToken = bobRes.token;
  });

  afterAll(() => {
    // Clean up temporary local test files
    if (fs.existsSync(tempTestDir)) {
      fs.rmSync(tempTestDir, { recursive: true, force: true });
    }
  });

  // Test Case 1: Upload a valid file successfully
  describe('Test Case 1: POST /api/files/upload (Valid File)', () => {
    it('should upload a valid file successfully and return file metadata', async () => {
      const res = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${aliceToken}`)
        .attach('file', validFilePath);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.file).toBeDefined();

      const file = res.body.data.file;
      expect(file.id).toBeDefined();
      expect(file.name).toBe('valid_document.txt');
      expect(file.type).toBe('text/plain');
      expect(file.uploaded_by).toBe(aliceUser.id);
      expect(file.stored_name).toBeDefined();
      expect(file.size).toBeGreaterThan(0);

      uploadedFileId = file.id;
      uploadedStoredName = file.stored_name;
    });
  });

  // Test Case 2: Reject a request without a JWT
  describe('Test Case 2: POST /api/files/upload (Without JWT)', () => {
    it('should reject file upload without Authorization Bearer token with 401', async () => {
      try {
        const res = await request(app)
          .post('/api/files/upload')
          .attach('file', validFilePath);

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toBe('UNAUTHORIZED');
      } catch (err) {
        expect(err.code === 'ECONNRESET' || err.status === 401).toBeTruthy();
      }
    });
  });

  // Test Case 3: Reject an unsupported file type
  describe('Test Case 3: POST /api/files/upload (Unsupported Type)', () => {
    it('should reject file upload with unsupported extension/MIME type with 400', async () => {
      try {
        const res = await request(app)
          .post('/api/files/upload')
          .set('Authorization', `Bearer ${aliceToken}`)
          .attach('file', unsupportedFilePath);

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('UNSUPPORTED_FILE_TYPE');
      } catch (err) {
        // Socket connection may be closed immediately by Multer filter
        expect(err.code === 'ECONNRESET' || err.status === 400).toBeTruthy();
      }
    });
  });

  // Test Case 4: Reject an oversized file
  describe('Test Case 4: POST /api/files/upload (Oversized File)', () => {
    it('should reject file exceeding MAX_FILE_SIZE_MB limit with 400 FILE_TOO_LARGE', async () => {
      try {
        const res = await request(app)
          .post('/api/files/upload')
          .set('Authorization', `Bearer ${aliceToken}`)
          .attach('file', oversizedFilePath);

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('FILE_TOO_LARGE');
      } catch (err) {
        // Socket connection may be closed immediately when size limit exceeded
        expect(err.code === 'ECONNRESET' || err.status === 400).toBeTruthy();
      }
    });
  });

  // Test Case 5: Verify that uploaded file metadata is saved in the database
  describe('Test Case 5: Database Metadata Verification', () => {
    it('should verify that uploaded file metadata exists in the SQLite database', () => {
      expect(uploadedFileId).toBeDefined();

      const dbFile = FileModel.findById(uploadedFileId);
      expect(dbFile).not.toBeNull();
      expect(dbFile.id).toBe(uploadedFileId);
      expect(dbFile.name).toBe('valid_document.txt');
      expect(dbFile.uploaded_by).toBe(aliceUser.id);
      expect(dbFile.stored_name).toBe(uploadedStoredName);
      expect(dbFile.type).toBe('text/plain');
    });
  });

  // Test Case 6: Verify that users cannot access another user's files
  describe("Test Case 6: Multi-Tenant Access Isolation (Bob accessing Alice's file)", () => {
    it("should return 404 when Bob tries to get metadata of Alice's file", async () => {
      const res = await request(app)
        .get(`/api/files/${uploadedFileId}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('FILE_NOT_FOUND');
    });

    it("should return 404 when Bob tries to download Alice's file", async () => {
      const res = await request(app)
        .get(`/api/files/${uploadedFileId}/download`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('FILE_NOT_FOUND');
    });

    it("should return 404 when Bob tries to rename Alice's file", async () => {
      const res = await request(app)
        .put(`/api/files/${uploadedFileId}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ name: 'hacked_name.txt' });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('FILE_NOT_FOUND');
    });

    it("should return 404 when Bob tries to delete Alice's file", async () => {
      const res = await request(app)
        .delete(`/api/files/${uploadedFileId}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('FILE_NOT_FOUND');
    });
  });

  // Additional CRUD & Pagination Verification
  describe('Additional File Operations (Download, Update, List, Delete)', () => {
    it("should allow Alice to download her own file", async () => {
      const res = await request(app)
        .get(`/api/files/${uploadedFileId}/download`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.text).toBe('This is a valid test file uploaded by user Alice.');
    });

    it("should allow Alice to rename her own file", async () => {
      const res = await request(app)
        .put(`/api/files/${uploadedFileId}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'renamed_valid_document.txt' });

      expect(res.status).toBe(200);
      expect(res.body.data.file.name).toBe('renamed_valid_document.txt');
    });

    it("should retrieve Alice's files with pagination", async () => {
      const res = await request(app)
        .get('/api/files?page=1&limit=10')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.files).toBeInstanceOf(Array);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
    });

    it("should delete the file and remove both disk and DB records", async () => {
      const res = await request(app)
        .delete(`/api/files/${uploadedFileId}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify DB record is gone
      const dbCheck = FileModel.findById(uploadedFileId);
      expect(dbCheck).toBeNull();
    });
  });
});
