/**
 * @file materials.controller.ts
 * @description HTTP side of study notes.
 */
import type { NextFunction, Request, Response } from 'express';
import { ApiResponse } from '../../utils/apiResponse.js';
import { MaterialsService } from './materials.service.js';

export class MaterialsController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      return ApiResponse.success(res, await MaterialsService.list(req.schoolId!, req.query, req.user!));
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      return ApiResponse.created(res, await MaterialsService.create(req.schoolId!, req.user!, req.body), 'Note shared');
    } catch (error) {
      next(error);
    }
  }

  static async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await MaterialsService.remove(req.schoolId!, req.user!, req.params.id);
      return ApiResponse.success(res, null, 'Note removed');
    } catch (error) {
      next(error);
    }
  }
}
