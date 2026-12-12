/** Supertest helpers for the API tests (Part 2b). */
import type { ApiError, Patient } from '@fakey/shared';
import request from 'supertest';
import { expect } from 'vitest';
import { createApp, type AppOptions } from '../../src/app';
import { patientFields } from './emulator';

export const BASE = '/api/v1';

/**
 * A test client. The rate limit is lifted unless a test sets it: suites send
 * far more than 300 requests a minute. The rate-limit tests use the default.
 */
export function client(options: AppOptions = { rateLimit: Number.MAX_SAFE_INTEGER }) {
  return request(createApp(options));
}

/** A valid create body with a unique last name. */
export const body = patientFields;

/** Asserts the spec's error shape and returns it. */
export function expectError(
  response: { status: number; body: unknown },
  status: number,
  code: string,
): ApiError['error'] {
  expect(response.status).toBe(status);
  const { error } = response.body as ApiError;
  expect(error.code).toBe(code);
  expect(typeof error.message).toBe('string');
  expect(Object.keys(response.body as object)).toEqual(['error']);
  return error;
}

export async function createVia(
  api: ReturnType<typeof client>,
  overrides: Parameters<typeof patientFields>[0] = {},
): Promise<Patient> {
  const response = await api.post(`${BASE}/patients`).send(body(overrides));
  expect(response.status).toBe(201);
  return response.body as Patient;
}
