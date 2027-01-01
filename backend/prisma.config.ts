import dotenv from 'dotenv';
import fs from 'fs';
import { defineConfig } from 'prisma/config';

// Same rule as src/config/load-env.ts, repeated because the production image has no src folder.
if (process.env.NODE_ENV !== 'test') {
  const useLocal = process.env.NODE_ENV !== 'production' && fs.existsSync('.env.local');
  dotenv.config({ path: useLocal ? '.env.local' : '.env', quiet: true });
}

export default defineConfig({
  schema: './prisma/schema.prisma',
  migrations: { path: './prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
