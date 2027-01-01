/**
 * @file s3.storage.ts
 * @description Keeps files in AWS S3, Cloudflare R2 or MinIO. The bucket should be private: files
 * are read through the API.
 */
import { DeleteObjectCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'stream';
import { env } from '../../config/env.js';
import type { StorageProvider } from './storage.provider.js';

export class S3StorageProvider implements StorageProvider {
  private bucket: string;
  private client: S3Client;

  constructor() {
    const { AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = env;
    if (!AWS_S3_BUCKET || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
      throw new Error('STORAGE_DRIVER=s3 needs AWS_S3_BUCKET, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY');
    }
    this.bucket = AWS_S3_BUCKET;

    // The bucket name is often pasted onto the end of the endpoint
    let endpoint = env.AWS_S3_ENDPOINT?.replace(/\/+$/, '') || undefined;
    if (endpoint?.endsWith(`/${this.bucket}`)) endpoint = endpoint.slice(0, -(this.bucket.length + 1));

    this.client = new S3Client({
      region: env.AWS_REGION || 'auto',
      endpoint,
      credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
    });
  }

  async save(key: string, contents: Buffer, mimeType: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: contents, ContentType: mimeType }),
    );
  }

  async open(key: string) {
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return (result.Body as Readable | undefined) ?? null;
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }

  async remove(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}
