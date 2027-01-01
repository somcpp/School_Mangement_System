import { defineConfig } from 'vitest/config';

/** API tests against a real local database. Run with `npm run test:api`. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.spec.ts'],
    globalSetup: './tests/integration/global-setup.ts',
    testTimeout: 15_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      // The only database these tests may use. They never read a settings file.
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/school_test_db?schema=public',
      JWT_ACCESS_SECRET: 'test_super_secret_jwt_access_key_min_16_chars_secure',
      JWT_REFRESH_SECRET: 'test_super_secret_jwt_refresh_key_min_16_chars_secure',
      RAZORPAY_KEY_ID: 'rzp_test_only',
      RAZORPAY_KEY_SECRET: 'test_key_secret',
      RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret',
      STORAGE_DRIVER: 'local',
      UPLOAD_DIR: 'node_modules/.test-uploads',
    },
  },
});
