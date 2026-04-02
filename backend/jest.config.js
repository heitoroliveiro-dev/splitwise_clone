module.exports = {
  testEnvironment: 'node',
  coveragePathIgnorePatterns: ['/node_modules/'],
  testMatch: ['**/__tests__/**/*.js', '**/?(*.)+(spec|test).js'],
  collectCoverageFrom: [
    'services/**/*.js',
    'models/**/*.js',
    'controllers/**/*.js',
    '!**/node_modules/**',
    '!**/.git/**',
  ],
  verbose: true,
};
