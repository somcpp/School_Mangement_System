import path from 'path';
import { describe, expect, it } from 'vitest';
import { resolveEnvFile } from './load-env.js';

const cwd = path.resolve('/app');
const yes = () => true;
const no = () => false;

describe('resolveEnvFile', () => {
  it('reads no file in tests', () => {
    expect(resolveEnvFile({ NODE_ENV: 'test' }, cwd, yes)).toBeNull();
    expect(resolveEnvFile({ VITEST: 'true' }, cwd, yes)).toBeNull();
  });

  it('prefers .env.local in development', () => {
    expect(resolveEnvFile({}, cwd, yes)).toBe(path.join(cwd, '.env.local'));
  });

  it('falls back to .env when there is no local file', () => {
    expect(resolveEnvFile({}, cwd, no)).toBe(path.join(cwd, '.env'));
  });

  it('ignores .env.local in production', () => {
    expect(resolveEnvFile({ NODE_ENV: 'production' }, cwd, yes)).toBe(path.join(cwd, '.env'));
  });
});
