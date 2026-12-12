/** Rate limit, body limit, unknown routes and unexpected errors (spec: Errors). */
import express from 'express';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp, rateLimitKey } from '../../src/app';
import { API_LIMITS } from '../../src/config';
import { bodyLimit } from '../../src/http/body-limit';
import { errorHandler } from '../../src/http/error-handler';
import { BASE, body, client, expectError } from '../support/api';

describe('rate limit (429)', () => {
  it('allows 300 requests a minute per IP, then returns RATE_LIMITED', async () => {
    const api = client({});
    for (let i = 0; i < API_LIMITS.rateLimit; i += 1) {
      const response = await api.get(`${BASE}/nope`);
      expect(response.status).toBe(404);
    }
    const limited = await api.get(`${BASE}/patients/stats`);
    expectError(limited, 429, 'RATE_LIMITED');
    expect(limited.headers.ratelimit).toMatch(/r=0/);
  });

  it('counts each client IP separately (behind Hosting, whose edge address varies)', async () => {
    const api = client({ rateLimit: 2 });
    let edge = 0;
    const from = (ip: string) =>
      api.get(`${BASE}/nope`).set('x-forwarded-for', `${ip}, 198.51.100.${++edge}`);
    await from('203.0.113.1');
    await from('203.0.113.1');
    expectError(await from('203.0.113.1'), 429, 'RATE_LIMITED');
    expect((await from('203.0.113.2')).status).toBe(404);
  });
});

describe('rate-limit key', () => {
  it('uses the IP, groups IPv6 by subnet and never returns undefined', () => {
    expect(rateLimitKey('203.0.113.7')).toBe('203.0.113.7');
    expect(rateLimitKey('2001:db8:1:2::1')).toBe(rateLimitKey('2001:db8:1:2::2'));
    expect(rateLimitKey(undefined)).toBe('unknown-ip');
    expect(rateLimitKey('')).toBe('unknown-ip');
  });
});

describe('body limit (413)', () => {
  it('rejects a body over 10 KB with PAYLOAD_TOO_LARGE', async () => {
    const api = client();
    const big = { ...body(), city: 'a'.repeat(API_LIMITS.bodyLimitBytes) };
    expectError(await api.post(`${BASE}/patients`).send(big), 413, 'PAYLOAD_TOO_LARGE');
  });

  it('rejects a large chunked body that declares no length', async () => {
    const server = createApp({ rateLimit: 100 }).listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const json = JSON.stringify({ ...body(), city: 'a'.repeat(API_LIMITS.bodyLimitBytes) });
      const response = await new Promise<{ status: number; body: unknown }>((resolve, reject) => {
        const req = httpRequest(
          {
            port,
            method: 'POST',
            path: `${BASE}/patients`,
            headers: { 'content-type': 'application/json' },
          },
          (res) => {
            let data = '';
            res.on('data', (chunk: Buffer) => (data += chunk.toString()));
            res.on('end', () =>
              resolve({ status: res.statusCode ?? 0, body: JSON.parse(data) as unknown }),
            );
          },
        );
        req.on('error', reject);
        // Written in pieces with no Content-Length, so Node sends it chunked.
        for (let i = 0; i < json.length; i += 1000) req.write(json.slice(i, i + 1000));
        req.end();
      });
      expectError(response, 413, 'PAYLOAD_TOO_LARGE');
    } finally {
      server.close();
    }
  });

  it('measures the raw body Cloud Functions already parsed', () => {
    const middleware = bodyLimit(10);
    const next = vi.fn();
    middleware({ rawBody: Buffer.alloc(11), headers: {} } as never, {} as never, next);
    expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ status: 413 }));
    middleware(
      { rawBody: Buffer.alloc(10), headers: { 'content-length': '99' } } as never,
      {} as never,
      next,
    );
    expect(next).toHaveBeenLastCalledWith(undefined);
  });
});

describe('unknown routes', () => {
  it.each([
    ['get', '/'],
    ['get', '/api'],
    ['get', `${BASE}`],
    ['get', '/api/v2/patients'],
    ['put', `${BASE}/patients/00000000-0000-4000-8000-000000000000`],
    ['post', `${BASE}/patients/stats`],
  ] as const)('%s %s returns 404 NOT_FOUND', async (method, path) => {
    expectError(await client()[method](path), 404, 'NOT_FOUND');
  });
});

describe('unexpected errors (500)', () => {
  it('returns INTERNAL_ERROR without internal details', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new Error('connection to db-internal.example:5432 failed for user admin');
    });
    app.use(errorHandler);
    const response = await request(app).get('/boom');
    const error = expectError(response, 500, 'INTERNAL_ERROR');
    expect(error.message).toBe('Unexpected server error');
    expect(response.text).not.toMatch(/db-internal|admin|5432|stack/);
  });

  it('leaves a response that already started to Express', () => {
    const next = vi.fn();
    const error = new Error('late');
    errorHandler(error, {} as never, { headersSent: true } as never, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
