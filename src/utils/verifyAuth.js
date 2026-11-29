const AuthService = require('../services/authService');
const UserModel = require('../models/userModel');
const jwt = require('jsonwebtoken');

async function verifyAuth() {
  console.log('--- Starting Authentication Verification ---');

  const testUser = {
    username: `auth_tester_${Date.now()}`,
    email: `auth_test_${Date.now()}@example.com`,
    password: 'SecurePassword123!',
  };

  try {
    // 1. Test Registration
    console.log(`1. Testing Registration for ${testUser.username}...`);
    const regResult = await AuthService.register(testUser);
    console.log('✓ Registration successful:', {
      id: regResult.user.id,
      username: regResult.user.username,
      email: regResult.user.email,
      tokenLength: regResult.token.length,
    });

    // 2. Test Duplicate Registration Prevention
    console.log('2. Testing Duplicate User Prevention...');
    try {
      await AuthService.register(testUser);
      console.error('✗ ERROR: Duplicate registration was not blocked!');
    } catch (err) {
      console.log('✓ Duplicate registration correctly rejected:', err.message);
    }

    // 3. Test Login with Valid Credentials (Email)
    console.log('3. Testing Login with Email...');
    const loginEmailResult = await AuthService.login({
      identifier: testUser.email,
      password: testUser.password,
    });
    console.log('✓ Login with Email successful. Token received.');

    // 4. Test Login with Valid Credentials (Username)
    console.log('4. Testing Login with Username...');
    const loginUserResult = await AuthService.login({
      identifier: testUser.username,
      password: testUser.password,
    });
    console.log('✓ Login with Username successful. Token received.');

    // 5. Test Login with Wrong Password
    console.log('5. Testing Login with Invalid Password...');
    try {
      await AuthService.login({
        identifier: testUser.email,
        password: 'WrongPassword!',
      });
      console.error('✗ ERROR: Login with wrong password succeeded!');
    } catch (err) {
      console.log('✓ Invalid password correctly rejected:', err.message);
    }

    // 6. Test JWT Decoding & Verification
    console.log('6. Verifying JWT Token Payload...');
    const decoded = jwt.verify(loginEmailResult.token, process.env.JWT_SECRET);
    console.log('✓ Decoded token payload:', {
      id: decoded.id,
      username: decoded.username,
      email: decoded.email,
      exp: new Date(decoded.exp * 1000).toISOString(),
    });

    // 7. Cleanup
    UserModel.delete(regResult.user.id);
    console.log('✓ Cleaned up test user.');

    console.log('--- Authentication Verification Completed Successfully! ---');
  } catch (error) {
    console.error('Authentication verification encountered an error:', error);
  }
}

verifyAuth();
