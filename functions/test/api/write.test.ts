/** POST, PATCH and DELETE (spec: API, Concurrent edits, Database schema → Rules). */
import type { Patient, PatientHistoryResponse } from '@fakey/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BASE, body, client, createVia, expectError } from '../support/api';
import { resetDatabase } from '../support/emulator';

const api = client();
beforeEach(resetDatabase);

const history = async (id: string) =>
  ((await api.get(`${BASE}/patients/${id}/history`)).body as PatientHistoryResponse).data;
const patch = (id: string, payload: object, query = '') =>
  api.patch(`${BASE}/patients/${id}${query}`).send(payload);

describe('POST /patients', () => {
  it('creates a patient: 201, Location, normalized fields, version 1, initial history', async () => {
    const input = {
      ...body(),
      firstName: '  José ',
      middleName: '   ',
      street2: '',
    };
    const response = await api.post(`${BASE}/patients`).send(input);
    expect(response.status).toBe(201);
    const patient = response.body as Patient;
    expect(response.headers.location).toBe(`${BASE}/patients/${patient.id}`);
    expect(patient).toMatchObject({
      firstName: 'José',
      middleName: null,
      street2: null,
      lastName: input.lastName,
      version: 1,
    });
    expect(Object.keys(patient).sort()).toEqual(
      [
        'id',
        'firstName',
        'middleName',
        'lastName',
        'dateOfBirth',
        'status',
        'street1',
        'street2',
        'city',
        'state',
        'zip',
        'createdAt',
        'updatedAt',
        'version',
      ].sort(),
    );
    expect(await history(patient.id)).toEqual([
      { changedAt: patient.createdAt, status: { from: null, to: input.status }, changes: [] },
    ]);
  });

  it('returns per-field errors in the error shape', async () => {
    const response = await api
      .post(`${BASE}/patients`)
      .send({ ...body(), zip: '1234', state: 'ma', firstName: '' });
    const error = expectError(response, 400, 'VALIDATION_ERROR');
    expect(error.message).toBe('Invalid patient data');
    expect(Object.keys(error.fields ?? {}).sort()).toEqual(['firstName', 'state', 'zip']);
  });

  it('rejects a missing body, an array and unknown fields', async () => {
    expectError(await api.post(`${BASE}/patients`), 400, 'VALIDATION_ERROR');
    expectError(await api.post(`${BASE}/patients`).send([body()]), 400, 'VALIDATION_ERROR');
    const error = expectError(
      await api.post(`${BASE}/patients`).send({ ...body(), id: 'x' }),
      400,
      'VALIDATION_ERROR',
    );
    expect(error.fields).toEqual({ id: 'Unknown field' });
  });

  it('rejects a non-JSON body', async () => {
    const response = await api
      .post(`${BASE}/patients`)
      .set('content-type', 'text/plain')
      .send('firstName=Jane');
    expectError(response, 400, 'VALIDATION_ERROR');
  });

  it('rejects malformed JSON', async () => {
    const response = await api
      .post(`${BASE}/patients`)
      .set('content-type', 'application/json')
      .send('{"firstName": ');
    const error = expectError(response, 400, 'VALIDATION_ERROR');
    expect(error.message).toBe('Request body is not valid JSON');
  });

  it.each([
    'confirmDuplicate=false',
    'confirmDuplicate=1',
    'force=true',
    'confirmDuplicate=true&confirmDuplicate=true',
  ])('rejects the query ?%s', async (query) => {
    expectError(await api.post(`${BASE}/patients?${query}`).send(body()), 400, 'VALIDATION_ERROR');
  });

  it('rejects a future date of birth', async () => {
    const error = expectError(
      await api.post(`${BASE}/patients`).send(body({ dateOfBirth: '2999-01-01' })),
      400,
      'VALIDATION_ERROR',
    );
    expect(Object.keys(error.fields ?? {})).toEqual(['dateOfBirth']);
  });
});

describe('PATCH /patients/:id', () => {
  it('updates only the fields sent and bumps version and updatedAt', async () => {
    const patient = await createVia(api, { middleName: 'Q' });
    const response = await patch(patient.id, { city: 'Peoria', version: 1 });
    expect(response.status).toBe(200);
    const updated = response.body as Patient;
    expect(updated).toEqual({
      ...patient,
      city: 'Peoria',
      version: 2,
      updatedAt: updated.updatedAt,
    });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(patient.updatedAt));
  });

  it('clears optional fields sent as null or empty', async () => {
    const patient = await createVia(api, { middleName: 'Q', street2: 'Apt 1' });
    const response = await patch(patient.id, { middleName: null, street2: '', version: 1 });
    expect(response.body).toMatchObject({ middleName: null, street2: null });
  });

  it('logs each save as one history entry: status change and changed fields (D-051)', async () => {
    const patient = await createVia(api, { status: 'INQUIRY', middleName: null, city: 'Austin' });
    await patch(patient.id, { city: 'Peoria', middleName: 'Q', version: 1 }).expect(200);
    // Re-sending the current values changes nothing, so it adds no entry.
    await patch(patient.id, { status: 'INQUIRY', city: 'Peoria', version: 2 }).expect(200);
    await patch(patient.id, { status: 'ACTIVE', version: 3 }).expect(200);

    expect((await history(patient.id)).map(({ status, changes }) => ({ status, changes }))).toEqual(
      [
        { status: { from: 'INQUIRY', to: 'ACTIVE' }, changes: [] },
        {
          status: null,
          changes: [
            { field: 'middleName', from: null, to: 'Q' },
            { field: 'city', from: 'Austin', to: 'Peoria' },
          ],
        },
        { status: { from: null, to: 'INQUIRY' }, changes: [] },
      ],
    );
  });

  it('goes up by 1 on each successful update', async () => {
    const patient = await createVia(api);
    for (let version = 1; version <= 3; version += 1) {
      const response = await patch(patient.id, { zip: `6000${version}`, version });
      expect((response.body as Patient).version).toBe(version + 1);
    }
  });

  it('rejects a stale version with EDIT_CONFLICT and changes nothing', async () => {
    const patient = await createVia(api);
    await patch(patient.id, { city: 'Peoria', version: 1 }).expect(200);
    const before = (await api.get(`${BASE}/patients/${patient.id}`)).body as Patient;

    expectError(await patch(patient.id, { status: 'CHURNED', version: 1 }), 409, 'EDIT_CONFLICT');
    expectError(await patch(patient.id, { status: 'CHURNED', version: 7 }), 409, 'EDIT_CONFLICT');
    expect((await api.get(`${BASE}/patients/${patient.id}`)).body).toEqual(before);
    expect(await history(patient.id)).toHaveLength(2);
  });

  it('lets exactly one of two simultaneous edits with the same version succeed', async () => {
    const patient = await createVia(api, { status: 'INQUIRY' });
    const responses = await Promise.all([
      patch(patient.id, { status: 'ACTIVE', version: 1 }),
      patch(patient.id, { status: 'CHURNED', version: 1 }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expectError(
      responses.find((r) => r.status === 409)!,
      409,
      'EDIT_CONFLICT',
    );
    expect(((await api.get(`${BASE}/patients/${patient.id}`)).body as Patient).version).toBe(2);
    expect(await history(patient.id)).toHaveLength(2);
  });

  it('rejects a missing or invalid version with 400', async () => {
    const patient = await createVia(api);
    for (const payload of [
      { city: 'Peoria' },
      { city: 'Peoria', version: 0 },
      { city: 'Peoria', version: '1' },
      { city: 'Peoria', version: 1.5 },
    ]) {
      const error = expectError(await patch(patient.id, payload), 400, 'VALIDATION_ERROR');
      expect(Object.keys(error.fields ?? {})).toEqual(['version']);
    }
  });

  it('rejects a body with nothing to change', async () => {
    const patient = await createVia(api);
    expectError(await patch(patient.id, { version: 1 }), 400, 'VALIDATION_ERROR');
  });

  it('returns 404 for missing and deleted patients, 400 for a bad ID', async () => {
    const patient = await createVia(api);
    await api.delete(`${BASE}/patients/${patient.id}`).expect(204);
    expectError(await patch(patient.id, { city: 'X', version: 1 }), 404, 'NOT_FOUND');
    expectError(await patch('nope', { city: 'X', version: 1 }), 400, 'VALIDATION_ERROR');
  });
});

describe('DELETE /patients/:id', () => {
  it('soft-deletes: 204, then 404 everywhere and hidden from list and stats', async () => {
    const patient = await createVia(api, { status: 'ACTIVE' });
    const response = await api.delete(`${BASE}/patients/${patient.id}`);
    expect(response.status).toBe(204);
    expect(response.text).toBe('');

    expectError(await api.get(`${BASE}/patients/${patient.id}`), 404, 'NOT_FOUND');
    expectError(await api.delete(`${BASE}/patients/${patient.id}`), 404, 'NOT_FOUND');
    expect((await api.get(`${BASE}/patients`)).body).toMatchObject({ data: [], total: 0 });
    expect((await api.get(`${BASE}/patients/stats`)).body).toMatchObject({ total: 0 });
  });

  it('returns 404 for a missing patient and 400 for a bad ID or query', async () => {
    expectError(
      await api.delete(`${BASE}/patients/00000000-0000-4000-8000-000000000000`),
      404,
      'NOT_FOUND',
    );
    expectError(await api.delete(`${BASE}/patients/1`), 400, 'VALIDATION_ERROR');
    const patient = await createVia(api);
    expectError(
      await api.delete(`${BASE}/patients/${patient.id}?hard=true`),
      400,
      'VALIDATION_ERROR',
    );
  });
});
