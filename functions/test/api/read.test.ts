/** GET endpoints: list, stats, one patient, history (spec: API, List parameters). */
import {
  PAGE_SIZES,
  type Patient,
  type PatientHistoryResponse,
  type PatientListResponse,
} from '@fakey/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BASE, client, createVia, expectError } from '../support/api';
import { resetDatabase } from '../support/emulator';

const api = client();
beforeEach(resetDatabase);

const list = async (query: string) => {
  const response = await api.get(`${BASE}/patients${query}`);
  expect(response.status).toBe(200);
  return response.body as PatientListResponse;
};
const ids = (patients: Patient[]) => patients.map((p) => p.id);

describe('GET /patients', () => {
  it('returns the list shape with defaults, newest first', async () => {
    const a = await createVia(api);
    const b = await createVia(api);
    const result = await list('');
    expect(result).toEqual({ data: [b, a], total: 2, page: 1, pageSize: 25 });
  });

  it('returns an empty page when there are no patients', async () => {
    expect(await list('')).toEqual({ data: [], total: 0, page: 1, pageSize: 25 });
  });

  it.each(PAGE_SIZES)('accepts pageSize %i', async (size) => {
    expect((await list(`?pageSize=${size}`)).pageSize).toBe(size);
  });

  it('pages through results', async () => {
    const created: Patient[] = [];
    for (let i = 0; i < 27; i += 1) created.push(await createVia(api));
    const newestFirst = ids(created).reverse();
    const page2 = await list('?page=2&pageSize=25');
    expect(ids(page2.data)).toEqual(newestFirst.slice(25));
    expect(page2).toMatchObject({ total: 27, page: 2, pageSize: 25 });
    expect((await list('?page=9')).data).toEqual([]);
  });

  it('filters by status', async () => {
    const active = await createVia(api, { status: 'ACTIVE' });
    await createVia(api, { status: 'CHURNED' });
    const result = await list('?status=ACTIVE');
    expect(ids(result.data)).toEqual([active.id]);
    expect(result.total).toBe(1);
  });

  it('searches names by default and addresses in address mode', async () => {
    const named = await createVia(api, { firstName: 'Quincy' });
    const placed = await createVia(api, { city: 'Quincy' });
    expect(ids((await list('?search=quin')).data)).toEqual([named.id]);
    expect(ids((await list('?search=quin&searchMode=name')).data)).toEqual([named.id]);
    expect(ids((await list('?search=quin&searchMode=address')).data)).toEqual([placed.id]);
  });

  it('treats blank search as no search, and trims it', async () => {
    const a = await createVia(api, { lastName: 'Trimmed' });
    await createVia(api);
    expect((await list('?search=%20%20')).total).toBe(2);
    expect(ids((await list('?search=%20trimmed%20')).data)).toEqual([a.id]);
  });

  it('sorts by a column, ascending by default, and descending', async () => {
    const b = await createVia(api, { lastName: 'Bravo' });
    const a = await createVia(api, { lastName: 'Alpha' });
    const c = await createVia(api, { lastName: 'Charlie' });
    expect(ids((await list('?sort=lastName')).data)).toEqual([a.id, b.id, c.id]);
    expect(ids((await list('?sort=lastName&order=asc')).data)).toEqual([a.id, b.id, c.id]);
    expect(ids((await list('?sort=lastName&order=desc')).data)).toEqual([c.id, b.id, a.id]);
  });

  it.each([
    ['searchMode=email', 'searchMode'],
    ['status=active', 'status'],
    ['status=DELETED', 'status'],
    ['sort=password', 'sort'],
    ['sort=lastName&order=up', 'order'],
    ['order=desc', 'order'],
    ['page=0', 'page'],
    ['page=-1', 'page'],
    ['page=1.5', 'page'],
    ['page=01', 'page'],
    ['page=1e3', 'page'],
    ['page=', 'page'],
    ['pageSize=10', 'pageSize'],
    ['pageSize=1000', 'pageSize'],
    ['page=1&page=2', 'page'],
    ['status=ACTIVE&status=CHURNED', 'status'],
    // Express 5's simple query parser keeps brackets as part of the key.
    ['sort[]=lastName', 'sort[]'],
    ['search=' + 'a'.repeat(101), 'search'],
    ['search=a%00b', 'search'],
    ['foo=bar', 'foo'],
  ])('rejects ?%s with a field error on %s', async (query, field) => {
    const response = await api.get(`${BASE}/patients?${query}`);
    const error = expectError(response, 400, 'VALIDATION_ERROR');
    expect(Object.keys(error.fields ?? {})).toContain(field);
  });
});

describe('GET /patients/stats', () => {
  it('counts every status, excluding deleted patients', async () => {
    await createVia(api, { status: 'ACTIVE' });
    await createVia(api, { status: 'ACTIVE' });
    const deleted = await createVia(api, { status: 'INQUIRY' });
    await api.delete(`${BASE}/patients/${deleted.id}`).expect(204);

    const response = await api.get(`${BASE}/patients/stats`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 2,
      byStatus: { INQUIRY: 0, ONBOARDING: 0, ACTIVE: 2, CHURNED: 0 },
    });
  });

  it('rejects query parameters', async () => {
    expectError(await api.get(`${BASE}/patients/stats?x=1`), 400, 'VALIDATION_ERROR');
  });
});

describe('GET /patients/:id', () => {
  it('returns the patient with its version', async () => {
    const patient = await createVia(api);
    const response = await api.get(`${BASE}/patients/${patient.id}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual(patient);
    expect(patient.version).toBe(1);
  });

  it('accepts an uppercase ID', async () => {
    const patient = await createVia(api);
    expect((await api.get(`${BASE}/patients/${patient.id.toUpperCase()}`)).body).toEqual(patient);
  });

  it('returns 404 for a missing patient', async () => {
    const error = expectError(
      await api.get(`${BASE}/patients/00000000-0000-4000-8000-000000000000`),
      404,
      'NOT_FOUND',
    );
    expect(error.fields).toBeUndefined();
  });

  it.each(['abc', '123', "' OR 1=1 --", '00000000000040008000000000000000', '%00'])(
    'returns 400 for the malformed ID %j',
    async (id) => {
      const error = expectError(
        await api.get(`${BASE}/patients/${encodeURIComponent(id)}`),
        400,
        'VALIDATION_ERROR',
      );
      expect(error.fields).toEqual({ id: 'Must be a valid patient ID' });
    },
  );

  it('rejects query parameters', async () => {
    const patient = await createVia(api);
    expectError(await api.get(`${BASE}/patients/${patient.id}?a=1`), 400, 'VALIDATION_ERROR');
  });
});

describe('GET /patients/:id/history', () => {
  it('returns the history, newest first', async () => {
    const patient = await createVia(api, { status: 'INQUIRY' });
    await api
      .patch(`${BASE}/patients/${patient.id}`)
      .send({ status: 'ACTIVE', version: 1 })
      .expect(200);

    const response = await api.get(`${BASE}/patients/${patient.id}/history`);
    expect(response.status).toBe(200);
    const { data } = response.body as PatientHistoryResponse;
    expect(data.map((h) => h.status)).toEqual([
      { from: 'INQUIRY', to: 'ACTIVE' },
      { from: null, to: 'INQUIRY' },
    ]);
  });

  it('returns 404 for missing and deleted patients, 400 for a bad ID', async () => {
    const patient = await createVia(api);
    await api.delete(`${BASE}/patients/${patient.id}`).expect(204);
    expectError(await api.get(`${BASE}/patients/${patient.id}/history`), 404, 'NOT_FOUND');
    expectError(
      await api.get(`${BASE}/patients/00000000-0000-4000-8000-000000000000/history`),
      404,
      'NOT_FOUND',
    );
    expectError(await api.get(`${BASE}/patients/nope/history`), 400, 'VALIDATION_ERROR');
    expectError(
      await api.get(`${BASE}/patients/${patient.id}/history?x=1`),
      400,
      'VALIDATION_ERROR',
    );
  });
});
