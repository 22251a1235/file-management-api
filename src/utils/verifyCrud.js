const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../app');
const AuthService = require('../services/authService');
const UserModel = require('../models/userModel');
const FileModel = require('../models/fileModel');

async function verifyCrud() {
  console.log('--- Starting Milestone 5 CRUD Verification ---');

  const tempDir = path.resolve(__dirname, '../../temp_crud_test');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  // 1. Create two separate users: Alice (Owner) and Bob (Unauthorized User)
  const aliceData = {
    username: `alice_${Date.now()}`,
    email: `alice_${Date.now()}@example.com`,
    password: 'AlicePassword123!',
  };
  const bobData = {
    username: `bob_${Date.now()}`,
    email: `bob_${Date.now()}@example.com`,
    password: 'BobPassword123!',
  };

  const alice = await AuthService.register(aliceData);
  const bob = await AuthService.register(bobData);
  console.log(`✓ Created User Alice (ID: ${alice.user.id})`);
  console.log(`✓ Created User Bob   (ID: ${bob.user.id})`);

  let aliceFileIds = [];
  let storedFilenames = [];

  try {
    // 2. Alice uploads 3 files
    console.log('1. Alice uploads 3 sample files...');
    for (let i = 1; i <= 3; i++) {
      const filePath = path.join(tempDir, `alice_doc_${i}.txt`);
      fs.writeFileSync(filePath, `Content of Alice document ${i}`);

      const res = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${alice.token}`)
        .attach('file', filePath);

      if (res.status !== 201) throw new Error(`Upload ${i} failed: ${res.text}`);
      aliceFileIds.push(res.body.data.file.id);
      storedFilenames.push(res.body.data.file.stored_name);
    }
    console.log(`✓ Uploaded 3 files for Alice. IDs: [${aliceFileIds.join(', ')}]`);

    // 3. Test Pagination: GET /api/files?page=1&limit=2
    console.log('2. Testing GET /api/files with pagination (page=1, limit=2)...');
    const pageRes = await request(app)
      .get('/api/files?page=1&limit=2')
      .set('Authorization', `Bearer ${alice.token}`);

    if (pageRes.status !== 200) throw new Error(`Pagination failed: ${pageRes.text}`);
    const { files, pagination } = pageRes.body.data;
    console.log('✓ Pagination response:', {
      returnedFiles: files.length,
      total: pagination.total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: pagination.totalPages,
      hasNextPage: pagination.hasNextPage,
    });
    if (files.length !== 2 || pagination.total !== 3 || pagination.totalPages !== 2) {
      throw new Error('Pagination calculations mismatch!');
    }

    // 4. Test Single File Metadata: GET /api/files/:id
    console.log('3. Testing GET /api/files/:id for Alice...');
    const singleRes = await request(app)
      .get(`/api/files/${aliceFileIds[0]}`)
      .set('Authorization', `Bearer ${alice.token}`);
    if (singleRes.status !== 200) throw new Error(`Get by ID failed: ${singleRes.text}`);
    console.log('✓ Retrieved file metadata:', singleRes.body.data.file.name);

    // 5. Test Multi-Tenant Security Isolation: Bob tries to access Alice's file
    console.log("4. Testing Cross-User Isolation (Bob tries to GET Alice's file)...");
    const bobAccessRes = await request(app)
      .get(`/api/files/${aliceFileIds[0]}`)
      .set('Authorization', `Bearer ${bob.token}`);
    if (bobAccessRes.status === 404) {
      console.log("✓ Access blocked! Bob received 404 Not Found for Alice's file.");
    } else {
      throw new Error(`Security breach! Bob received status: ${bobAccessRes.status}`);
    }

    // 6. Test File Download: GET /api/files/:id/download
    console.log('5. Testing GET /api/files/:id/download for Alice...');
    const downloadRes = await request(app)
      .get(`/api/files/${aliceFileIds[0]}/download`)
      .set('Authorization', `Bearer ${alice.token}`);
    if (downloadRes.status !== 200) throw new Error(`Download failed: ${downloadRes.text}`);
    console.log('✓ File download successful! Content received:', downloadRes.text);

    // 7. Test Bob tries to download Alice's file
    console.log("6. Testing Download Security (Bob tries to download Alice's file)...");
    const bobDownloadRes = await request(app)
      .get(`/api/files/${aliceFileIds[0]}/download`)
      .set('Authorization', `Bearer ${bob.token}`);
    if (bobDownloadRes.status === 404) {
      console.log('✓ Download blocked! Bob received 404 Not Found.');
    } else {
      throw new Error(`Security breach! Bob downloaded Alice's file: ${bobDownloadRes.status}`);
    }

    // 8. Test Metadata Update: PUT /api/files/:id
    console.log('7. Testing PUT /api/files/:id (Renaming original filename)...');
    const updateRes = await request(app)
      .put(`/api/files/${aliceFileIds[0]}`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ name: 'renamed_alice_doc.txt' });
    if (updateRes.status !== 200) throw new Error(`Update failed: ${updateRes.text}`);
    console.log('✓ File renamed successfully. New name:', updateRes.body.data.file.name);

    // 9. Test Bob tries to update Alice's file
    console.log("8. Testing Update Security (Bob tries to rename Alice's file)...");
    const bobUpdateRes = await request(app)
      .put(`/api/files/${aliceFileIds[0]}`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ name: 'hacked_name.txt' });
    if (bobUpdateRes.status === 404) {
      console.log('✓ Update blocked! Bob received 404 Not Found.');
    } else {
      throw new Error(`Security breach! Bob updated Alice's file: ${bobUpdateRes.status}`);
    }

    // 10. Test Delete: DELETE /api/files/:id
    console.log('9. Testing DELETE /api/files/:id for Alice...');
    const fileToDeleteId = aliceFileIds[0];
    const storedNameToVerify = storedFilenames[0];
    const deleteRes = await request(app)
      .delete(`/api/files/${fileToDeleteId}`)
      .set('Authorization', `Bearer ${alice.token}`);
    if (deleteRes.status !== 200) throw new Error(`Delete failed: ${deleteRes.text}`);
    console.log('✓ Deletion API returned 200 OK.');

    // Verify physical file was removed from storage/
    const diskPath = path.resolve(process.env.UPLOAD_DIR || './storage', storedNameToVerify);
    if (!fs.existsSync(diskPath)) {
      console.log('✓ Physical file verified removed from disk.');
    } else {
      throw new Error('Physical file still exists on disk after deletion!');
    }

    // Verify database record was removed
    const dbRecord = FileModel.findById(fileToDeleteId);
    if (!dbRecord) {
      console.log('✓ Database record verified removed from SQLite.');
    } else {
      throw new Error('Database record still exists in SQLite after deletion!');
    }

    console.log('--- Milestone 5 CRUD Verification Completed Successfully! ---');
  } finally {
    // Clean up storage disk files
    storedFilenames.forEach((sName) => {
      const diskPath = path.resolve(process.env.UPLOAD_DIR || './storage', sName);
      if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
    });
    // Clean up temp test directory
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    // Clean up users (cascades in DB)
    UserModel.delete(alice.user.id);
    UserModel.delete(bob.user.id);
    console.log('✓ Cleanup completed.');
  }
}

verifyCrud().catch(console.error);
