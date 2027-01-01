/**
 * @file exams.controller.ts
 * @description Controller for Examinations, schedules, marks entry, and report cards.
 */

import { Request, Response, NextFunction } from 'express';
import { ExamsService } from './exams.service.js';
import { ResultsService } from './results.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class ExamsController {
  static async createExam(req: Request, res: Response, next: NextFunction) {
    try {
      const exam = await ExamsService.createExam(req.schoolId!, req.body);
      return ApiResponse.created(res, exam, 'Exam created successfully');
    } catch (error) {
      next(error);
    }
  }

  static async listExams(req: Request, res: Response, next: NextFunction) {
    try {
      const exams = await ExamsService.listExams(
        req.schoolId!,
        req.query.academicYearId as string
      );
      return ApiResponse.success(res, exams);
    } catch (error) {
      next(error);
    }
  }

  static async getExamDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const exam = await ExamsService.getExamDetails(req.schoolId!, req.params.id);
      return ApiResponse.success(res, exam);
    } catch (error) {
      next(error);
    }
  }

  static async addExamSubject(req: Request, res: Response, next: NextFunction) {
    try {
      const schedule = await ExamsService.addExamSubject(
        req.schoolId!,
        req.params.examId,
        req.body
      );
      return ApiResponse.created(res, schedule, 'Exam subject schedule added successfully');
    } catch (error) {
      next(error);
    }
  }

  static async submitMarks(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await ExamsService.submitMarks(
        req.schoolId!,
        req.body,
        req.user!.userId,
        req.user
      );
      return ApiResponse.success(res, result, 'Exam marks recorded successfully');
    } catch (error) {
      next(error);
    }
  }

  static async setPublished(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ExamsService.setPublished(
        req.schoolId!,
        req.params.examId,
        req.body.published,
        req.user!.userId
      );
      return ApiResponse.success(res, data, req.body.published ? 'Results published' : 'Results are no longer shown to families');
    } catch (error) {
      next(error);
    }
  }

  static async getReportCard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ResultsService.getReportCard(
        req.schoolId!,
        req.params.examId,
        req.params.studentId,
        req.user
      );
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  static async getStudentResults(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ResultsService.getStudentResults(req.schoolId!, req.params.studentId, req.user);
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  static async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ResultsService.getSummary(req.schoolId!, req.params.examId, req.user);
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  static async getClassResults(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ResultsService.getClassResults(
        req.schoolId!,
        req.params.examId,
        req.params.classId,
        req.user
      );
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  static async getMarkSheet(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await ResultsService.getMarkSheet(req.schoolId!, req.params.paperId, req.user);
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }
}
