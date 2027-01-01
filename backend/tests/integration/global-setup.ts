/**
 * Creates the test database if it is missing and applies the migrations. Each test file makes its
 * own schools, so nothing has to be emptied first and the files can run side by side.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

export default async function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL as string;
  const target = new URL(databaseUrl);
  const admin = new URL(databaseUrl);
  admin.pathname = '/postgres';
  admin.search = '';

  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect().catch(() => {
    throw new Error('These tests need the local database. Start it with: docker compose up -d --wait postgres');
  });
  const name = target.pathname.slice(1);
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (!rowCount) await client.query(`CREATE DATABASE "${name}"`);
  await client.end();

  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });

  return () => fs.rmSync('node_modules/.test-uploads', { recursive: true, force: true });
}
