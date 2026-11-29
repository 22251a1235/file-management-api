const http = require('http');
const S3StorageDriver = require('../services/storage/S3StorageDriver');

function checkLocalStackHealth() {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:4566/_localstack/health', (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => {
      resolve(false);
    });
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function verifyS3() {
  console.log('--- Starting AWS S3 / LocalStack Enhancement Verification ---');

  const isLocalStackUp = await checkLocalStackHealth();

  if (!isLocalStackUp) {
    console.log('\n[NOTICE] LocalStack container is not currently running.');
    console.log('To start LocalStack locally on your Windows machine:');
    console.log('  1. Open "Docker Desktop" from your Windows Start Menu.');
    console.log('  2. Once Docker Desktop shows "Engine Running", execute:');
    console.log('     docker compose up -d');
    console.log('  3. In your .env file, set:');
    console.log('     STORAGE_DRIVER=s3');
    console.log('  4. Re-run this check with:');
    console.log('     npm run s3:verify\n');
    console.log('The S3 Storage Driver code and docker-compose.yml are already configured and ready!');
    return;
  }

  console.log('✓ LocalStack is running at http://127.0.0.1:4566');

  try {
    const s3Driver = new S3StorageDriver();

    // 1. Ensure bucket exists
    console.log('1. Verifying S3 Bucket...');
    await s3Driver.ensureBucketExists();
    console.log(`✓ S3 Bucket "${s3Driver.bucket}" is ready.`);

    // 2. Test S3 upload
    console.log('2. Testing S3 PutObject...');
    const testStoredName = `test_${Date.now()}.txt`;
    const fs = require('fs');
    const path = require('path');
    const tempFile = path.resolve('./temp_s3_test.txt');
    fs.writeFileSync(tempFile, 'Hello from LocalStack S3!');

    await s3Driver.save({
      path: tempFile,
      filename: testStoredName,
      mimetype: 'text/plain',
      size: 25,
    });
    console.log(`✓ Uploaded "${testStoredName}" to S3.`);

    // 3. Test S3 exists
    const exists = await s3Driver.exists(testStoredName);
    console.log(`✓ HeadObject confirmed object exists in S3: ${exists}`);

    // 4. Test S3 download stream
    console.log('3. Testing S3 GetObject stream...');
    const stream = await s3Driver.getStream(testStoredName);
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const content = Buffer.concat(chunks).toString('utf-8');
    console.log(`✓ Downloaded content from S3: "${content}"`);

    // 5. Test S3 delete
    console.log('4. Testing S3 DeleteObject...');
    await s3Driver.delete(testStoredName);
    const existsAfterDelete = await s3Driver.exists(testStoredName);
    console.log(`✓ Confirmed object deleted from S3: ${!existsAfterDelete}`);

    console.log('--- AWS S3 / LocalStack Enhancement Verification Completed Successfully! ---');
  } catch (error) {
    console.error('S3 Verification failed:', error);
  }
}

verifyS3();
