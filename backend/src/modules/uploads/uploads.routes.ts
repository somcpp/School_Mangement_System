/**
 * @file uploads.routes.ts
 * @description File uploads. Every route, including opening a file, needs a signed-in person.
 */
import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRoles } from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { uploadAvatarFile, uploadMultipleFiles, uploadSingleFile } from './upload.middleware.js';
import { uploadsController } from './uploads.controller.js';

const fileIdSchema = z.object({ params: z.object({ id: z.string().uuid('Invalid file id') }) });

export const uploadRoutes = Router();

uploadRoutes.use(authenticate);

uploadRoutes.get('/config', requireRoles(UserRole.SUPER_ADMIN), uploadsController.getConfig);
uploadRoutes.get('/files/:id', validate(fileIdSchema), uploadsController.openFile);
uploadRoutes.post('/', uploadSingleFile, uploadsController.uploadSingle);
uploadRoutes.post('/avatar', uploadAvatarFile, uploadsController.uploadAvatar);
uploadRoutes.post('/multiple', uploadMultipleFiles, uploadsController.uploadMultiple);
uploadRoutes.delete('/files/:id', validate(fileIdSchema), uploadsController.deleteFile);
