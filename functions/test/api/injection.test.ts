/**
 * The shared injection payload suite against every endpoint that takes input
 * (spec: Security tests). Rejected input never reaches the database: nothing
 * is created or changed.
 */
import {
  EXTRA_FIELDS,
  LITERAL_NAME_TEXT,
  REJECTED_TEXT,
  SEARCH_LITERAL,
  SEARCH_REJECTED,
  WRONG_TYPES,
} from '@fakey/shared/test/payloads';
import type { Patient, PatientListResponse } from '@fakey/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { API_LIMITS } from '../../src/config';
import { BASE, body, client, createVia, expectError } from '../support/api';
import { resetDatabase } from '../support/emulator';

const api = client();
/** Node's default header limit is 16 KB; longer URLs never reach the app. */
const MAX_URL_LENGTH = 16_000;
const TEXT_FIELDS = ['firstName', 'middleName', 'lastName', 'street1', 'street2', 'city'] as const;
const ALL_FIELDS = [...TEXT_FIELDS, 'dateOfBirth', 'status', 'state', 'zip'] as const;

/** A body over the size cap is refused with 413 before validation. */
const expectRejected = (response: { status: number; body: unknown }, payload: object) =>
  JSON.stringify(payload).length > API_LIMITS.bodyLimitBytes
    ? expectError(response, 413, 'PAYLOAD_TOO_LARGE')
    : expectError(response, 400, 'VALIDATION_ERROR');

let existing: Patient;

beforeAll(async () => {
  await resetDatabase();
  existing = await createVia(api, { status: 'ACTIVE' });
});

const total = async () => ((await api.get(`${BASE}/patients`)).body as PatientListResponse).total;

describe('POST and PATCH reject hostile text in every text field', () => {
  for (const field of TEXT_FIELDS) {
    it(field, async () => {
      for (const text of REJECTED_TEXT) {
        const created = { ...body(), [field]: text };
        expectRejected(await api.post(`${BASE}/patients`).send(created), created);
        const update = { [field]: text, version: existing.version };
        expectRejected(await api.patch(`${BASE}/patients/${existing.id}`).send(update), update);
      }
      expect(await total()).toBe(1);
      expect((await api.get(`${BASE}/patients/${existing.id}`)).body).toEqual(existing);
    });
  }
});

describe('POST and PATCH reject wrong types in every field', () => {
  for (const field of ALL_FIELDS) {
    it(field, async () => {
      for (const value of WRONG_TYPES) {
        const created = { ...body(), [field]: value };
        const error = expectError(
          await api.post(`${BASE}/patients`).send(created),
          400,
          'VALIDATION_ERROR',
        );
        expect(Object.keys(error.fields ?? {})).toContain(field);
        expectError(
          await api.patch(`${BASE}/patients/${existing.id}`).send({ [field]: value, version: 1 }),
          400,
          'VALIDATION_ERROR',
        );
      }
      expect(await total()).toBe(1);
    });
  }
});

describe('POST and PATCH reject fields a client must never set', () => {
  it.each(EXTRA_FIELDS)('%j', async (extra) => {
    const created = { ...body(), ...extra };
    const raw = JSON.stringify(created);
    const response = await api
      .post(`${BASE}/patients`)
      .set('content-type', 'application/json')
      .send(raw);
    const error = expectError(response, 400, 'VALIDATION_ERROR');
    for (const key of Object.keys(extra)) expect(error.fields?.[key]).toBe('Unknown field');

    expectError(
      await api
        .patch(`${BASE}/patients/${existing.id}`)
        .set('content-type', 'application/json')
        .send(JSON.stringify({ city: 'X', version: 1, ...extra })),
      400,
      'VALIDATION_ERROR',
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('search treats hostile text as literal', () => {
  it.each(['name', 'address'])('%s mode', async (searchMode) => {
    for (const text of SEARCH_LITERAL) {
      const response = await api.get(`${BASE}/patients`).query({ search: text, searchMode });
      expect(response.status).toBe(200);
      expect((response.body as PatientListResponse).total).toBe(0);
    }
  });

  it('rejects control characters and oversized text', async () => {
    for (const text of SEARCH_REJECTED) {
      const url = `${BASE}/patients?search=${encodeURIComponent(text)}`;
      if (url.length > MAX_URL_LENGTH) {
        // Node refuses URLs past its header size limit before the app runs:
        // a 431 response on Linux, a closed connection on macOS.
        const outcome = await api.get(url).then(
          (response) => response.status,
          () => 'connection closed',
        );
        expect([431, 'connection closed']).toContain(outcome);
        continue;
      }
      const error = expectError(await api.get(url), 400, 'VALIDATION_ERROR');
      expect(Object.keys(error.fields ?? {})).toEqual(['search']);
    }
  });
});

describe('every query parameter and path ID rejects injection', () => {
  const PARAMS = ['searchMode', 'status', 'sort', 'order', 'page', 'pageSize'];
  it.each(PARAMS)('%s', async (param) => {
    for (const text of REJECTED_TEXT.slice(0, 30)) {
      const query = param === 'order' ? { sort: 'lastName', order: text } : { [param]: text };
      expectError(await api.get(`${BASE}/patients`).query(query), 400, 'VALIDATION_ERROR');
    }
  });

  it('confirmDuplicate', async () => {
    for (const text of REJECTED_TEXT.slice(0, 30)) {
      expectError(
        await api.post(`${BASE}/patients`).query({ confirmDuplicate: text }).send(body()),
        400,
        'VALIDATION_ERROR',
      );
    }
  });

  it('patient IDs on every route', async () => {
    for (const text of REJECTED_TEXT.slice(0, 30)) {
      const path = `${BASE}/patients/${encodeURIComponent(text)}`;
      for (const response of [
        await api.get(path),
        await api.get(`${path}/history`),
        await api.patch(path).send({ city: 'X', version: 1 }),
        await api.delete(path),
      ]) {
        // An encoded slash can't reach the :id route at all.
        if (response.status === 404) expectError(response, 404, 'NOT_FOUND');
        else expectError(response, 400, 'VALIDATION_ERROR');
      }
    }
    expect(await total()).toBe(1);
  });
});

describe('SQL-shaped names are stored and returned unchanged', () => {
  it.each(LITERAL_NAME_TEXT)('%j', async (text) => {
    const patient = await createVia(api, { lastName: text });
    expect(patient.lastName).toBe(text);
    expect(((await api.get(`${BASE}/patients/${patient.id}`)).body as Patient).lastName).toBe(text);
    const found = await api.get(`${BASE}/patients`).query({ search: text });
    expect((found.body as PatientListResponse).data.map((p) => p.id)).toContain(patient.id);
  });
});
