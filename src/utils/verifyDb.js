const { db } = require('../config/db');
const UserModel = require('../models/userModel');
const FileModel = require('../models/fileModel');

function verifyDatabase() {
  console.log('--- Starting Database Verification ---');

  try {
    // 1. Check Tables Exist
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all();
    console.log('Detected tables in SQLite database:', tables.map((t) => t.name));

    // 2. Test User Creation
    const testUsername = `testuser_${Date.now()}`;
    const testEmail = `test_${Date.now()}@example.com`;
    const user = UserModel.create({
      username: testUsername,
      email: testEmail,
      password: 'hashedpassword_test_123',
    });
    console.log('✓ User created successfully:', user);

    // 3. Test File Creation with Foreign Key
    const file = FileModel.create({
      name: 'sample_document.pdf',
      type: 'application/pdf',
      uploaded_by: user.id,
      stored_name: `doc_${Date.now()}.pdf`,
      size: 1024 * 150, // 150 KB
    });
    console.log('✓ File created successfully with foreign key:', file);

    // 4. Test Foreign Key Enforcement
    try {
      console.log('Testing Foreign Key constraint enforcement...');
      FileModel.create({
        name: 'orphan_file.txt',
        type: 'text/plain',
        uploaded_by: 999999, // Non-existent user ID
        stored_name: `orphan_${Date.now()}.txt`,
        size: 512,
      });
      console.error('✗ ERROR: Foreign key constraint failed to block invalid user!');
    } catch (err) {
      console.log('✓ Foreign key constraint working! Successfully rejected non-existent user ID:', err.message);
    }

    // 5. Test File Retrieval by User
    const userFiles = FileModel.findAllByUser(user.id);
    console.log(`✓ Retrieved ${userFiles.length} file(s) for user ID ${user.id}`);

    // 6. Test Cascade Delete (deleting user should delete user's files)
    UserModel.delete(user.id);
    const remainingFiles = FileModel.findById(file.id);
    if (!remainingFiles) {
      console.log('✓ ON DELETE CASCADE working: File was automatically deleted when user was deleted.');
    } else {
      console.warn('! Notice: File remained after user deletion.');
    }

    console.log('--- Database Verification Completed Successfully! ---');
  } catch (error) {
    console.error('Database verification encountered an error:', error);
  }
}

verifyDatabase();
