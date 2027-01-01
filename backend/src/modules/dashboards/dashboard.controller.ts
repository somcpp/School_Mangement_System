/**
 * @file dashboard.controller.ts
 * @description Controller for Super Admin and School Admin Dashboard aggregations.
 */

import { Request, Response, NextFunction } from 'express';
import { DashboardService } from './dashboard.service.js';
import { HomeService } from './home.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class DashboardController {
  /**
   * Super Admin Platform Dashboard
   */
  static async getSuperAdminDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await DashboardService.getSuperAdminDashboard();
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  /**
   * The school admin's home
   */
  static async getSchoolAdminDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await HomeService.forAdmin(req.schoolId!);
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }

  /**
   * The teacher's home
   */
  static async getTeacherDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await HomeService.forTeacher(req.schoolId!, req.user!.userId);
      return ApiResponse.success(res, data);
    } catch (error) {
      next(error);
    }
  }
}
