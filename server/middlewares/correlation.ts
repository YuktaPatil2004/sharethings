import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.ts';

export function correlationMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim()
      ? incomingId.trim().slice(0, 64)
      : crypto.randomBytes(6).toString('hex');

  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      logger.info('HTTP request completed', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    }
  });
  next();
}
