const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../app');
const AuthService = require('../services/authService');
const UserModel = require('../models/userModel');
const FileModel = require('../models/fileModel');

async function verifyUpload() {
  console.log('--- Starting File Upload Verification ---');

  // 1. Create a temporary user
  const testUser = {
    username: `uploader_${Date.now()}`,
    email: `uploader_${Date.now()}@example.com`,
    password: 'UploadTestPassword123!',
  };
  const { user, token } = await AuthService.register(testUser);
  console.log(`✓ Test user registered: ${user.username} (ID: ${user.id})`);

  // 2. Create a temporary dummy file to upload
  const tempDir = path.resolve(__dirname, '../../temp_test');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
  const sampleFilePath = path.join(tempDir, 'sample_report.txt');
  fs.writeFileSync(sampleFilePath, 'This is a test file for the Node.js File Management REST API.');

  let uploadedFileId = null;
  let storedFilename = null;

  try {
    // 3. Test Successful Upload with valid JWT
    console.log('1. Testing Valid File Upload (POST /api/files/upload)...');
    const res = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', sampleFilePath);

    if (res.status !== 201) {
      throw new Error(`Upload failed with status ${res.status}: ${JSON.stringify(res.body)}`);
    }

    console.log('✓ File uploaded successfully! HTTP Status: 201');
    const uploaded = res.body.data.file;
    uploadedFileId = uploaded.id;
    storedFilename = uploaded.stored_name;
    console.log('  File ID:      ', uploaded.id);
    console.log('  Original Name:', uploaded.name);
    console.log('  Stored Name:  ', uploaded.stored_name);
    console.log('  MIME Type:    ', uploaded.type);
    console.log('  File Size:    ', uploaded.size, 'bytes');
    console.log('  Uploaded By:  ', uploaded.uploaded_by);

    // 4. Verify physical file exists in storage/
    const diskPath = path.resolve(process.env.UPLOAD_DIR || './storage', storedFilename);
    if (fs.existsSync(diskPath)) {
      console.log(`✓ Physical file confirmed on disk at: ${diskPath}`);
    } else {
      throw new Error(`File was NOT found on disk at: ${diskPath}`);
    }

    // 5. Verify database record exists in SQLite
    const dbRecord = FileModel.findById(uploadedFileId);
    if (dbRecord && dbRecord.stored_name === storedFilename) {
      console.log('✓ Database record confirmed in SQLite "files" table.');
    } else {
      throw new Error('Database record was missing or mismatched in SQLite!');
    }

    // 6. Test Security Rejection: Upload without Token
    console.log('2. Testing Security Rejection (No Bearer Token)...');
    const noAuthRes = await request(app).post('/api/files/upload');
    if (noAuthRes.status === 401) {
      console.log('✓ Successfully blocked unauthenticated upload (HTTP 401).');
    } else {
      console.error('✗ Failed to block unauthenticated request:', noAuthRes.status);
    }

    // 7. Test Validation Rejection: Unsupported File Type
    console.log('3. Testing File Type Filter (Disallowed .exe file)...');
    const disallowedFilePath = path.join(tempDir, 'malicious.exe');
    fs.writeFileSync(disallowedFilePath, 'MZdummy');
    try {
      const badTypeRes = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', disallowedFilePath);
      if (badTypeRes.status === 400) {
        console.log('✓ Successfully rejected unsupported file type (HTTP 400).');
      }
    } catch (err) {
      if (err.code === 'ECONNRESET') {
        console.log('✓ Successfully rejected unsupported file type (connection terminated by server).');
      } else {
        throw err;
      }
    }
    if (fs.existsSync(disallowedFilePath)) fs.unlinkSync(disallowedFilePath);

    // 8. Test Missing File Field Rejection
    console.log('4. Testing Missing File Field...');
    const noFileRes = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${token}`);
    if (noFileRes.status === 400) {
      console.log('✓ Successfully rejected missing file field (HTTP 400).');
    }

    console.log('--- File Upload Verification Completed Successfully! ---');
  } finally {
    // Cleanup physical uploaded file
    if (storedFilename) {
      const diskPath = path.resolve(process.env.UPLOAD_DIR || './storage', storedFilename);
      if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
    }
    // Cleanup temp test files
    if (fs.existsSync(sampleFilePath)) fs.unlinkSync(sampleFilePath);
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    // Cleanup user (cascades to files table)
    UserModel.delete(user.id);
    console.log('✓ Cleanup completed.');
  }
}

verifyUpload().catch(console.error);
