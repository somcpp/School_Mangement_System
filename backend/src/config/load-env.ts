/**
 * @file load-env.ts
 * @description Loads settings from a file, for development and production only.
 *
 * - Tests load nothing, so they can never reach a real database or service.
 * - `.env.local`, when present, is used instead of `.env` (not merged with it), so local
 *   work cannot pick up online credentials by accident.
 *
 * Variables already set in the shell always win. `prisma.config.ts` follows the same rule.
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

export const resolveEnvFile = (
  vars: NodeJS.ProcessEnv,
  cwd: string,
  exists: (file: string) => boolean = fs.existsSync,
): string | null => {
  if (vars.NODE_ENV === 'test' || vars.VITEST) return null;
  const local = path.resolve(cwd, '.env.local');
  if (vars.NODE_ENV !== 'production' && exists(local)) return local;
  return path.resolve(cwd, '.env');
};

export const loadEnv = () => {
  const file = resolveEnvFile(process.env, process.cwd());
  if (file) dotenv.config({ path: file, quiet: true });
};
