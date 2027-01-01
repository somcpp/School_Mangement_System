/**
 * @file validate.middleware.ts
 * @description Generic Zod validation middleware for Express routes.
 * Supports validating `body`, `query`, and `params`.
 */

import { Request, Response, NextFunction } from 'express';
import { ZodObject } from 'zod';

export const validate = (schema: ZodObject) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      // Assign sanitized and coerced data back to request
      req.body = parsed.body ?? req.body;
      req.query = (parsed.query as Request['query'] | undefined) ?? req.query;
      req.params = (parsed.params as Request['params'] | undefined) ?? req.params;

      next();
    } catch (error) {
      next(error);
    }
  };
};
