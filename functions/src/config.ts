/** API limits (plan "Confirmed values"). */
export const API_LIMITS = {
  /** Requests per IP per window. */
  rateLimit: 300,
  rateLimitWindowMs: 60_000,
  /** Request body cap: 10 KB. */
  bodyLimitBytes: 10 * 1024,
} as const;

/**
 * Proxy hops in front of the function (Firebase Hosting's edge, then Google's
 * front end), used by Express's `trust proxy` to find the client IP for rate
 * limiting. Google doesn't document the count. Verified in production (Phase
 * 3): with 1 hop, every request through Hosting got a fresh bucket, because
 * `req.ip` was Hosting's edge address, which changes per request.
 */
export const TRUST_PROXY_HOPS = 2;

/** All routes live under this prefix (Hosting passes the full path through). */
export const API_PREFIX = '/api/v1';
