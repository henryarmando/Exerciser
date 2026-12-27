// Days and clock changes in the tests are those of one place, wherever they run
process.env.TZ = 'America/New_York';

module.exports = {
  preset: 'jest-expo/android',
  // Swaps the animation library's native half for its JavaScript one
  resolver: 'react-native-reanimated/jest/resolver.js',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testMatch: ['<rootDir>/tests/**/*.test.tsx'],
};
