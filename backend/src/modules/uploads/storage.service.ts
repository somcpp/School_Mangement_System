/**
 * @file storage.service.ts
 * @description The storage chosen by STORAGE_DRIVER.
 */
import { env } from '../../config/env.js';
import { LocalStorageProvider } from './local.storage.js';
import { S3StorageProvider } from './s3.storage.js';
import type { StorageProvider } from './storage.provider.js';

export const storage: StorageProvider =
  env.STORAGE_DRIVER === 's3' ? new S3StorageProvider() : new LocalStorageProvider();
