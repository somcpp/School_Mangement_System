/**
 * @file storage.provider.ts
 * @description Where file contents are kept. Providers know only keys; who may open a file is
 * decided in uploads.service.ts.
 */
import type { Readable } from 'stream';

export interface StorageProvider {
  save(key: string, contents: Buffer, mimeType: string): Promise<void>;
  /** Returns null when the file is missing. */
  open(key: string): Promise<Readable | null>;
  remove(key: string): Promise<void>;
}
