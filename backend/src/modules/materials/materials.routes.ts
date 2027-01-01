/**
 * @file materials.routes.ts
 * @description Study notes: everyone in the class reads, teachers and admins write.
 */
import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRoles } from '../../middleware/rbac.middleware.js';
import { requireTenant } from '../../middleware/tenant.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { MaterialsController } from './materials.controller.js';
import { createNoteSchema, listNotesSchema, noteIdSchema } from './materials.schema.js';

const router = Router();
const writers = requireRoles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN);

router.use(authenticate, requireTenant);
router.get('/', validate(listNotesSchema), MaterialsController.list);
router.post('/', writers, validate(createNoteSchema), MaterialsController.create);
router.delete('/:id', writers, validate(noteIdSchema), MaterialsController.remove);

export const materialRoutes = router;
