/**
 * @file local.storage.ts
 * @description Keeps files in a folder on the server.
 */
import fs from 'fs/promises';
import path from 'path';
import { env } from '../../config/env.js';
import type { StorageProvider } from './storage.provider.js';

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

export class LocalStorageProvider implements StorageProvider {
  private baseDir = path.resolve(process.cwd(), env.UPLOAD_DIR);

  private locate(key: string) {
    const target = path.resolve(this.baseDir, key);
    if (!target.startsWith(this.baseDir + path.sep)) throw new Error('File key is outside the upload folder');
    return target;
  }

  async save(key: string, contents: Buffer) {
    const target = this.locate(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, contents);
  }

  async open(key: string) {
    try {
      const file = await fs.open(this.locate(key));
      return file.createReadStream();
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }

  async remove(key: string) {
    await fs.rm(this.locate(key), { force: true });
  }
}
