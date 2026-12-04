import crypto from 'node:crypto';
import express, { type Express } from 'express';
import { corsMiddleware, securityHeadersMiddleware } from './middlewares/security.ts';
import { apiRateLimitMiddleware } from './middlewares/apiRateLimit.ts';

/** Applies shared HTTP middleware to the API and frontend-serving Express app. */
export function configureApp(app: Express): Express {
  const trustProxy = process.env.TRUST_PROXY?.trim();
  if (trustProxy) {
    const numericHops = Number(trustProxy);
    if (Number.isInteger(numericHops) && numericHops >= 0) {
      app.set('trust proxy', numericHops);
    } else {
      app.set('trust proxy', trustProxy);
    }
  }

  app.use(securityHeadersMiddleware());
  app.use(corsMiddleware);
  app.use((req, res, next) => {
    const requestId = req.headers['x-request-id'] || crypto.randomBytes(6).toString('hex');
    res.setHeader('X-Request-Id', String(requestId));
    res.locals.requestId = String(requestId);
    next();
  });
  app.use(apiRateLimitMiddleware());
  app.use(express.json({ limit: '2mb' }));

  return app;
}

/** Exposes the current `/api/*` handlers at `/api/v1/*` without duplicating routes. */
export function mountVersionedApiAlias(app: Express): void {
  app.use((req, _res, next) => {
    if (req.url === '/api/v1' || req.url.startsWith('/api/v1/')) {
      req.url = req.url.replace(/^\/api\/v1(?=\/|$)/, '/api');
    }
    next();
  });
}
