/**
 * The Express app factory. Tests build the app directly with Supertest;
 * `index.ts` wraps it in a Cloud Function.
 */
import express, { type Express } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { API_LIMITS, API_PREFIX, TRUST_PROXY_HOPS } from './config';
import { bodyLimit } from './http/body-limit';
import { errorHandler } from './http/error-handler';
import { rateLimited, routeNotFound } from './http/errors';
import { patientsRouter } from './routes/patients';

/** Each app gets its own in-memory rate-limit store (per function instance). */
export interface AppOptions {
  /** Requests per IP per window (default 300, D-037). */
  rateLimit?: number;
  rateLimitWindowMs?: number;
}

/**
 * The rate-limit key: the client IP (IPv6 grouped by /56, the library's
 * default). The Functions emulator passes requests over a local socket, so
 * `req.ip` can be undefined there; those requests share one bucket, which is
 * stricter, never looser.
 */
export function rateLimitKey(ip: string | undefined): string {
  return ip === undefined || ip === '' ? 'unknown-ip' : ipKeyGenerator(ip);
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', TRUST_PROXY_HOPS);

  app.use(
    rateLimit({
      windowMs: options.rateLimitWindowMs ?? API_LIMITS.rateLimitWindowMs,
      limit: options.rateLimit ?? API_LIMITS.rateLimit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: (req) => rateLimitKey(req.ip),
      // This check scans the key generator's source for `req.ip` without
      // `ipKeyGenerator`; `rateLimitKey` does call it (tested), so it's a false positive.
      validate: { keyGeneratorIpFallback: false },
      handler: (_req, _res, next) => next(rateLimited()),
    }),
  );
  app.use(bodyLimit(API_LIMITS.bodyLimitBytes));
  app.use(express.json({ limit: API_LIMITS.bodyLimitBytes }));

  app.use(API_PREFIX, patientsRouter());
  app.use((_req, _res, next) => next(routeNotFound()));
  app.use(errorHandler);
  return app;
}
