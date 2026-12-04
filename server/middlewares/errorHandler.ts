import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { AppError } from '../utils/errors.ts';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = res.locals.requestId;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: err.message,
      code: err.code,
      errors: err.errors,
      ...(err.extra || {}),
    });
    return;
  }

  // Handle malformed JSON bodies
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({
      success: false,
      message: 'Invalid JSON request body.',
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
      errors: [],
    });
    return;
  }

  // Handle Mongoose duplicate key errors
  if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A duplicate record conflict occurred.',
      error: 'A duplicate record conflict occurred.',
      code: 'DUPLICATE_KEY',
      errors: [],
    });
    return;
  }

  // Handle Mongoose validation errors
  if (err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'ValidationError') {
    res.status(400).json({
      success: false,
      message: 'Input validation failed.',
      error: 'Input validation failed.',
      code: 'VALIDATION_ERROR',
      errors: [],
    });
    return;
  }

  logger.error('Unhandled server error', {
    requestId,
    method: req.method,
    path: req.originalUrl,
    errorMessage: err instanceof Error ? err.message : String(err),
    stack: !env.isProduction && err instanceof Error ? err.stack : undefined,
  });

  res.status(500).json({
    success: false,
    message: 'Internal server error.',
    error: 'Internal server error.',
    code: 'INTERNAL_SERVER_ERROR',
    errors: [],
  });
}
