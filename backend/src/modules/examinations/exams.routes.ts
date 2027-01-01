/**
 * @file exams.routes.ts
 * @description Express routes for Examinations, Marks, and Report Cards.
 */

import { Router } from 'express';
import { ExamsController } from './exams.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTenant } from '../../middleware/tenant.middleware.js';
import { requireRoles } from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createExamSchema,
  addExamSubjectSchema,
  classResultsSchema,
  examResultsSchema,
  markSheetSchema,
  publishSchema,
  reportCardSchema,
  studentResultsSchema,
  submitExamMarksSchema,
} from './exams.schema.js';
import { UserRole } from '@prisma/client';

const router = Router();

router.use(authenticate, requireTenant);

// Listing & Detail
router.get('/', ExamsController.listExams);
router.get('/:id', ExamsController.getExamDetails);

// Results of one student (who may open which student is checked in the service)
router.get('/:examId/report-card/:studentId', validate(reportCardSchema), ExamsController.getReportCard);
router.get('/students/:studentId/results', validate(studentResultsSchema), ExamsController.getStudentResults);

// How classes did, and the mark sheet of a paper (staff)
const staff = requireRoles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.SUPER_ADMIN);
router.get('/:examId/results', staff, validate(examResultsSchema), ExamsController.getSummary);
router.get('/:examId/results/:classId', staff, validate(classResultsSchema), ExamsController.getClassResults);
router.get('/papers/:paperId/marks', staff, validate(markSheetSchema), ExamsController.getMarkSheet);

// Exam Creation & Scheduling (School Admin / Super Admin)
router.post(
  '/',
  requireRoles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN),
  validate(createExamSchema),
  ExamsController.createExam
);

router.post(
  '/:examId/subjects',
  requireRoles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN),
  validate(addExamSubjectSchema),
  ExamsController.addExamSubject
);

router.patch(
  '/:examId/published',
  requireRoles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN),
  validate(publishSchema),
  ExamsController.setPublished
);

// Marks Entry (Teachers and Admins)
router.post(
  '/marks',
  requireRoles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.SUPER_ADMIN),
  validate(submitExamMarksSchema),
  ExamsController.submitMarks
);

export const examRoutes = router;
