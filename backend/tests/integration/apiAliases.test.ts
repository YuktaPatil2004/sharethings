import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { once } from 'node:events';
import { configureApp, mountVersionedApiAlias } from '../../server/app.ts';
import { errorHandler } from '../../server/middlewares/errorHandler.ts';
import { rootRouter } from '../../server/routes/root.routes.ts';

test('service root returns API landing information', async () => {
  const app = configureApp(express());
  app.use('/', rootRouter);

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      name: 'ShareThings API',
      status: 'ok',
      health: '/api/health',
      api: ['/api', '/api/v1'],
    });
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('versioned API alias reaches the existing unversioned route', async () => {
  const app = configureApp(express());
  mountVersionedApiAlias(app);
  app.get('/api/health', (req, res) => {
    res.json({ route: req.path });
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { route: '/api/health' });
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('malformed JSON receives the documented validation error shape', async () => {
  const app = configureApp(express());
  app.post('/api/echo', (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      success: false,
      message: 'Invalid JSON request body.',
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
      errors: [],
    });
  } finally {
    server.close();
    await once(server, 'close');
  }
});
