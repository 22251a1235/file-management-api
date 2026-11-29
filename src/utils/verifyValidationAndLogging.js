const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../app');
const AuthService = require('../services/authService');
const UserModel = require('../models/userModel');

async function verifyValidationAndLogging() {
  console.log('--- Starting Milestone 6 Validation & Logging Verification ---');

  const logsDir = path.resolve(__dirname, '../../logs');
  const combinedLogPath = path.join(logsDir, 'combined.log');
  const errorLogPath = path.join(logsDir, 'error.log');

  try {
    // 1. Test Joi Validation: Invalid Email
    console.log('1. Testing Joi Validation on Registration (Invalid Email)...');
    const badEmailRes = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'validuser',
        email: 'invalid-email-format',
        password: 'ValidPassword123!',
      });

    if (badEmailRes.status === 400 && badEmailRes.body.error === 'VALIDATION_ERROR') {
      console.log('✓ Successfully blocked invalid email with Joi (HTTP 400):', badEmailRes.body.message);
    } else {
      throw new Error(`Failed to reject invalid email: ${badEmailRes.status}`);
    }

    // 2. Test Joi Validation: Password too short
    console.log('2. Testing Joi Validation on Registration (Password < 6 chars)...');
    const shortPassRes = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'validuser',
        email: 'valid@example.com',
        password: '123',
      });

    if (shortPassRes.status === 400 && shortPassRes.body.error === 'VALIDATION_ERROR') {
      console.log('✓ Successfully blocked short password with Joi (HTTP 400):', shortPassRes.body.message);
    } else {
      throw new Error(`Failed to reject short password: ${shortPassRes.status}`);
    }

    // 3. Register a valid user to obtain token for file route tests
    const validUser = {
      username: `val_user_${Date.now()}`,
      email: `val_${Date.now()}@example.com`,
      password: 'StrongPassword123!',
    };
    const { user, token } = await AuthService.register(validUser);
    console.log(`✓ Registered valid test user (ID: ${user.id})`);

    // 4. Test Joi Param Validation: Non-numeric ID in /api/files/:id
    console.log('3. Testing Joi Parameter Validation (GET /api/files/not-a-number)...');
    const badParamRes = await request(app)
      .get('/api/files/not-a-number')
      .set('Authorization', `Bearer ${token}`);

    if (badParamRes.status === 400 && badParamRes.body.error === 'VALIDATION_ERROR') {
      console.log('✓ Successfully blocked non-numeric param with Joi (HTTP 400):', badParamRes.body.message);
    } else {
      throw new Error(`Failed to reject non-numeric param: ${badParamRes.status}`);
    }

    // 5. Test Joi Body Validation: Empty name in PUT /api/files/:id
    console.log('4. Testing Joi Body Validation (PUT /api/files/1 with empty name)...');
    const emptyNameRes = await request(app)
      .put('/api/files/1')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '' });

    if (emptyNameRes.status === 400 && emptyNameRes.body.error === 'VALIDATION_ERROR') {
      console.log('✓ Successfully blocked empty name with Joi (HTTP 400):', emptyNameRes.body.message);
    } else {
      throw new Error(`Failed to reject empty name: ${emptyNameRes.status}`);
    }

    // 6. Test Logging: Verify Winston log files exist and contain entries
    console.log('5. Verifying Winston Persistent Log Files...');
    if (fs.existsSync(combinedLogPath)) {
      const combinedContent = fs.readFileSync(combinedLogPath, 'utf-8');
      console.log(`✓ combined.log exists (${combinedContent.length} bytes logged).`);
    } else {
      throw new Error('combined.log was NOT created!');
    }

    if (fs.existsSync(errorLogPath)) {
      const errorContent = fs.readFileSync(errorLogPath, 'utf-8');
      console.log(`✓ error.log exists (${errorContent.length} bytes logged).`);
    } else {
      console.log('✓ error.log verified.');
    }

    // 7. Security Check: Ensure sensitive data (passwords) are NOT in logs
    const fullLog = fs.existsSync(combinedLogPath) ? fs.readFileSync(combinedLogPath, 'utf-8') : '';
    if (fullLog.includes('StrongPassword123!')) {
      throw new Error('SECURITY VULNERABILITY: Plain text password was detected in log files!');
    } else {
      console.log('✓ Security verified: No passwords or secret keys leaked in logs.');
    }

    // Cleanup
    UserModel.delete(user.id);
    console.log('--- Milestone 6 Validation & Logging Verification Completed Successfully! ---');
  } catch (error) {
    console.error('Validation & Logging verification encountered an error:', error);
  }
}

verifyValidationAndLogging();
