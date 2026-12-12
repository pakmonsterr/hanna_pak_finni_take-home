/**
 * Loads seed data through the API, like a real client (spec: Seed data →
 * Loading): `POST` each patient, `PATCH` status progressions, then `DELETE`
 * a few. Requests are throttled under the rate limit and retried on `429`.
 */
import {
  PATIENT_STATUSES,
  type Patient,
  type PatientStats,
  type PatientStatus,
} from '@fakey/shared';
import type { SeedPatient } from './generate';

/** Stays under the API's 300 requests/minute/IP. */
const REQUESTS_PER_MINUTE = 270;
const MAX_ATTEMPTS = 5;

export interface LoaderOptions {
  /** The API base, ending in `/api/v1`. */
  baseUrl: string;
  requestsPerMinute?: number;
  log?: (line: string) => void;
}

export class SeedError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createClient({
  baseUrl,
  requestsPerMinute = REQUESTS_PER_MINUTE,
  log = console.log,
}: LoaderOptions) {
  const interval = 60_000 / requestsPerMinute;
  let next = 0;

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      const wait = next - Date.now();
      if (wait > 0) await sleep(wait);
      next = Math.max(next, Date.now()) + interval;

      let res: Response | undefined;
      try {
        res = await fetch(`${baseUrl}${path}`, {
          method,
          headers: body === undefined ? {} : { 'content-type': 'application/json' },
          body: body === undefined ? null : JSON.stringify(body),
        });
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS) throw error;
      }
      if (res && res.status !== 429 && res.status < 500) {
        if (!res.ok) throw new SeedError(`${method} ${path} → ${res.status} ${await res.text()}`);
        return (res.status === 204 ? undefined : await res.json()) as T;
      }
      if (attempt >= MAX_ATTEMPTS) {
        throw new SeedError(
          `${method} ${path} → ${res?.status ?? 'network error'} after ${attempt} attempts`,
        );
      }
      const retryAfter = Number(res?.headers.get('retry-after'));
      const delay =
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2000 * attempt;
      log(`  ${res?.status ?? 'network error'} on ${method} ${path}; retrying in ${delay} ms`);
      await sleep(delay);
    }
  }

  return { request };
}

/** What `GET /patients/stats` should show once the seed is loaded. */
export function expectedStats(seed: SeedPatient[]): PatientStats {
  const byStatus = Object.fromEntries(PATIENT_STATUSES.map((s) => [s, 0])) as Record<
    PatientStatus,
    number
  >;
  for (const p of seed) {
    const final = p.statuses.at(-1);
    if (!p.deleted && final) byStatus[final]++;
  }
  return { total: Object.values(byStatus).reduce((a, b) => a + b, 0), byStatus };
}

export async function loadSeed(seed: SeedPatient[], options: LoaderOptions): Promise<PatientStats> {
  const log = options.log ?? console.log;
  const { request } = createClient(options);

  // Double-seed guard.
  const before = await request<PatientStats>('GET', '/patients/stats');
  if (before.total > 0) {
    throw new SeedError(`Refusing to seed: the database already has ${before.total} patients.`);
  }

  const patches = seed.reduce((n, p) => n + p.statuses.length - 1, 0);
  const deletes = seed.filter((p) => p.deleted).length;
  log(
    `Seeding ${seed.length} patients (${seed.length + patches + deletes} requests) into ${options.baseUrl}`,
  );

  const created: Patient[] = [];
  for (const [i, p] of seed.entries()) {
    const query = p.confirmDuplicate ? '?confirmDuplicate=true' : '';
    created.push(await request<Patient>('POST', `/patients${query}`, p.patient));
    if ((i + 1) % 100 === 0 || i + 1 === seed.length) log(`  created ${i + 1}/${seed.length}`);
  }

  let done = 0;
  for (const [i, p] of seed.entries()) {
    let current = created[i];
    for (const status of p.statuses.slice(1)) {
      if (!current) break;
      current = await request<Patient>('PATCH', `/patients/${current.id}`, {
        status,
        version: current.version,
      });
      done++;
    }
  }
  log(`  ${done} status changes`);

  for (const [i, p] of seed.entries()) {
    const patient = created[i];
    if (p.deleted && patient) await request<void>('DELETE', `/patients/${patient.id}`);
  }
  log(`  ${deletes} deleted`);

  const after = await request<PatientStats>('GET', '/patients/stats');
  log(`Done: ${JSON.stringify(after)}`);
  return after;
}
