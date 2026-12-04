import { Router } from 'express';

export const rootRouter = Router();

rootRouter.get('/', (_req, res) => {
  res.json({
    name: 'ShareThings API',
    status: 'ok',
    health: '/api/health',
    api: ['/api', '/api/v1'],
  });
});
