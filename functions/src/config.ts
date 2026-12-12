/** API limits (D-037, plan "Confirmed values"). */
export const API_LIMITS = {
  /** Requests per IP per window. */
  rateLimit: 300,
  rateLimitWindowMs: 60_000,
  /** Request body cap: 10 KB. */
  bodyLimitBytes: 10 * 1024,
} as const;

/**
 * Proxy hops in front of the function (Firebase Hosting → Cloud Run), used by
 * Express's `trust proxy` to find the client IP for rate limiting. Google
 * doesn't document the count; Phase 3 verifies it against the deployed API
 * (D-047).
 */
export const TRUST_PROXY_HOPS = 1;

/** All routes live under this prefix (Hosting passes the full path through). */
export const API_PREFIX = '/api/v1';
