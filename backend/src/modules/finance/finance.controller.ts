/**
 * @file finance.controller.ts
 * @description Controller for Fee Structures, Invoices, and Payment collections.
 */

import { Request, Response, NextFunction } from 'express';
import { FinanceService } from './finance.service.js';
import { PaymentsService } from './payments.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import type { InvoiceFilters } from './finance.schema.js';

export class FinanceController {
  static async createFeeStructure(req: Request, res: Response, next: NextFunction) {
    try {
      const feeStructure = await FinanceService.createFeeStructure(req.schoolId!, req.body);
      return ApiResponse.created(res, feeStructure, 'Fee structure created successfully');
    } catch (error) {
      next(error);
    }
  }

  static async listFeeStructures(req: Request, res: Response, next: NextFunction) {
    try {
      const structures = await FinanceService.listFeeStructures(
        req.schoolId!,
        req.query.academicYearId as string
      );
      return ApiResponse.success(res, structures);
    } catch (error) {
      next(error);
    }
  }

  static async generateInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await FinanceService.generateInvoices(
        req.schoolId!,
        req.body,
        req.user!.userId
      );
      return ApiResponse.success(res, result, 'Invoices generated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async listInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = getPaginationParams(req);
      const { studentId, status, state, search, academicYearId } = req.query as InvoiceFilters;
      const { total, invoices } = await FinanceService.listInvoices(
        req.schoolId!,
        pagination,
        { studentId, status, state, search, academicYearId },
        req.user
      );

      const meta = buildPaginationMeta(total, pagination);
      return ApiResponse.success(res, invoices, 'Invoices fetched successfully', 200, meta);
    } catch (error) {
      next(error);
    }
  }

  static async collectPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PaymentsService.collectPayment(
        req.schoolId!,
        req.body,
        req.user!.userId
      );
      return ApiResponse.success(res, result, 'Payment recorded successfully');
    } catch (error) {
      next(error);
    }
  }

  static async createFeeOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const order = await PaymentsService.createFeeOrder(req.schoolId!, req.body, req.user);
      return ApiResponse.success(res, order, 'Razorpay fee order created successfully');
    } catch (error) {
      next(error);
    }
  }

  static async verifyAndCollectOnlinePayment(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PaymentsService.verifyOnlinePayment(
        req.schoolId!,
        req.body,
        req.user!.userId,
        req.user
      );
      return ApiResponse.success(res, result, 'Online payment verified and recorded successfully');
    } catch (error) {
      next(error);
    }
  }

  static async getFeeOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const overview = await FinanceService.getFeeOverview(req.schoolId!, req.query.academicYearId as string);
      return ApiResponse.success(res, overview);
    } catch (error) {
      next(error);
    }
  }

  static async getFeeSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await FinanceService.getFeeSummary(
        req.schoolId!,
        req.query.academicYearId as string
      );
      return ApiResponse.success(res, summary);
    } catch (error) {
      next(error);
    }
  }
}
