module.exports = {
  testEnvironment: 'node',
  verbose: true,
  testTimeout: 20000,
  forceExit: true,
  clearMocks: true,
  setupFilesAfterEnv: ['./tests/setup.js'],
};
