import assert from 'node:assert/strict';
import test from 'node:test';
import { apiRateLimitMiddleware } from '../../server/middlewares/apiRateLimit.ts';

test('API rate limiter permits the configured limit and returns 429 afterward', () => {
  const middleware = apiRateLimitMiddleware({ windowMs: 60_000, maxRequests: 2 });
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown;
  let nextCalls = 0;
  const response = {
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return this;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
  };
  const request = { path: '/api/health', ip: 'test-rate-limit-ip' };
  const next = () => {
    nextCalls += 1;
  };

  middleware(request as never, response as never, next as never);
  middleware(request as never, response as never, next as never);
  assert.equal(nextCalls, 2);
  assert.equal(headers.get('RateLimit-Limit'), '2');
  assert.equal(headers.get('RateLimit-Remaining'), '0');

  middleware(request as never, response as never, next as never);
  assert.equal(statusCode, 429);
  assert.ok(Number(headers.get('Retry-After')) >= 1);
  assert.equal((body as { code?: string }).code, 'RATE_LIMITED');
  assert.equal(nextCalls, 2);
});

test('rate limiter does not count requests outside the API', () => {
  const middleware = apiRateLimitMiddleware({ maxRequests: 0 });
  let nextCalls = 0;
  const request = { path: '/browse', ip: 'test-non-api-rate-limit-ip' };
  const response = { setHeader() { return this; } };

  middleware(request as never, response as never, (() => { nextCalls += 1; }) as never);
  assert.equal(nextCalls, 1);
});
