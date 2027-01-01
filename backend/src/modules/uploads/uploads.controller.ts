/**
 * @file uploads.controller.ts
 * @description HTTP side of uploading, opening and deleting files.
 */
import { pipeline } from 'stream/promises';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/apiError.js';
import { isImage } from './file-type.js';
import { UploadsService } from './uploads.service.js';

const created = (res: Response, message: string, data: unknown) =>
  res.status(201).json({ status: 'success', message, data });

const category = (req: Request) => req.body?.category ?? req.query?.category;

export const uploadsController = {
  uploadSingle: async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) throw AppError.badRequest('Choose a file to upload.');
      created(res, 'File uploaded', await UploadsService.save(req.file, category(req), req.user!));
    } catch (error) {
      next(error);
    }
  },

  uploadAvatar: async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) throw AppError.badRequest('Choose a photo to upload.');
      created(res, 'Photo uploaded', await UploadsService.saveAvatar(req.file, req.user!));
    } catch (error) {
      next(error);
    }
  },

  uploadMultiple: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = (req.files ?? []) as Express.Multer.File[];
      if (files.length === 0) throw AppError.badRequest('Choose at least one file to upload.');
      const saved = await Promise.all(files.map((file) => UploadsService.save(file, category(req), req.user!)));
      created(res, `${saved.length} files uploaded`, saved);
    } catch (error) {
      next(error);
    }
  },

  openFile: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { file, contents } = await UploadsService.open(req.params.id, req.user!);
      const showInBrowser = file.mimeType === 'application/pdf' || isImage({ mimeType: file.mimeType, extension: '' });
      res.attachment(file.originalName); // writes the file name safely
      if (showInBrowser) {
        res.set('Content-Disposition', String(res.get('Content-Disposition')).replace(/^attachment/, 'inline'));
      }
      res.set({ 'Content-Type': file.mimeType, 'Cache-Control': 'private, max-age=3600' });
      await pipeline(contents, res);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      next(error);
    }
  },

  deleteFile: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await UploadsService.remove(req.params.id, req.user!);
      res.status(200).json({ status: 'success', message: 'File deleted', data: { id: req.params.id } });
    } catch (error) {
      next(error);
    }
  },

  getConfig: (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'success',
      data: { driver: env.STORAGE_DRIVER, bucket: env.AWS_S3_BUCKET ?? null, region: env.AWS_REGION ?? null },
    });
  },
};
