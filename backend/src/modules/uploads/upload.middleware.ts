/**
 * @file upload.middleware.ts
 * @description Reads uploaded files into memory, with size limits. What a file really is gets
 * checked later, from its contents.
 */
import multer from 'multer';

const MB = 1024 * 1024;
const upload = (fileSize: number, files: number) =>
  multer({ storage: multer.memoryStorage(), defParamCharset: 'utf8', limits: { fileSize, files, fields: 10 } });

export const uploadSingleFile = upload(10 * MB, 1).single('file');
export const uploadAvatarFile = upload(5 * MB, 1).single('avatar');
export const uploadMultipleFiles = upload(10 * MB, 5).array('files', 5);
