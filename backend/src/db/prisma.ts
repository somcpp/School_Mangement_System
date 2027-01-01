/**
 * @file prisma.ts
 * @description Singleton Prisma client instance for shared database operations.
 * Uses @prisma/adapter-pg for direct PostgreSQL connection in Prisma 7+.
 */

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { env } from '../config/env.js';

const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
const adapter = new PrismaPg(pool);

const createClient = () =>
  new PrismaClient({
    adapter,
    // Left out of every result unless a query asks for it, so it cannot slip into a response
    omit: { user: { passwordHash: true } },
    log:
      env.NODE_ENV === 'development'
        ? ['warn', 'error']
        : ['error'],
  });

const globalForPrisma = global as unknown as { prisma?: ReturnType<typeof createClient> };

export const prisma = globalForPrisma.prisma ?? createClient();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/** The client or an open transaction: whatever a shared query helper can run on. */
export type Db = Omit<typeof prisma, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;
