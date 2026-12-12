/** Duplicate patients on create and edit (spec: Duplicate patients, D-038, D-039, D-044). */
import type { Patient } from '@fakey/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BASE, body, client, createVia, expectError } from '../support/api';
import { resetDatabase } from '../support/emulator';

const api = client();
beforeEach(resetDatabase);

const SAME_PERSON = { firstName: 'Ann', lastName: 'Lee', dateOfBirth: '1980-02-02' };
const post = (payload: object, query = '') => api.post(`${BASE}/patients${query}`).send(payload);
const patch = (id: string, payload: object, query = '') =>
  api.patch(`${BASE}/patients/${id}${query}`).send(payload);

describe('on create', () => {
  it('rejects the same key and address with DUPLICATE_PATIENT and the match', async () => {
    const original = await createVia(api, SAME_PERSON);
    const error = expectError(await post(body(SAME_PERSON)), 409, 'DUPLICATE_PATIENT');
    expect(error.matches).toEqual([original]);
  });

  it('rejects it when only the middle name or letter case and spacing differ', async () => {
    await createVia(api, { ...SAME_PERSON, middleName: 'Kay' });
    expectError(await post(body({ ...SAME_PERSON, middleName: 'Jo' })), 409, 'DUPLICATE_PATIENT');
    expectError(
      await post(
        body({
          ...SAME_PERSON,
          firstName: 'ANN',
          lastName: 'lee',
          city: 'SPRINGFIELD',
          street1: '123  Main  St',
        }),
      ),
      409,
      'DUPLICATE_PATIENT',
    );
  });

  it('never lets confirmDuplicate override an exact duplicate', async () => {
    await createVia(api, SAME_PERSON);
    expectError(await post(body(SAME_PERSON), '?confirmDuplicate=true'), 409, 'DUPLICATE_PATIENT');
  });

  it('warns with POSSIBLE_DUPLICATE at a different address, and saves when confirmed', async () => {
    const original = await createVia(api, SAME_PERSON);
    const elsewhere = body({ ...SAME_PERSON, street1: '9 Oak Ave' });
    const error = expectError(await post(elsewhere), 409, 'POSSIBLE_DUPLICATE');
    expect(error.matches).toEqual([original]);
    expect((await api.get(`${BASE}/patients`)).body).toMatchObject({ total: 1 });

    const response = await post(elsewhere, '?confirmDuplicate=true');
    expect(response.status).toBe(201);
    expect((await api.get(`${BASE}/patients`)).body).toMatchObject({ total: 2 });
  });

  it('saves twins (different first name) without a warning', async () => {
    await createVia(api, SAME_PERSON);
    expect((await post(body({ ...SAME_PERSON, firstName: 'Anna' }))).status).toBe(201);
  });

  it('ignores deleted patients, so the same person can be added again', async () => {
    const original = await createVia(api, SAME_PERSON);
    await api.delete(`${BASE}/patients/${original.id}`).expect(204);
    expect((await post(body(SAME_PERSON))).status).toBe(201);
    // A deleted namesake doesn't trigger a warning either.
    expect(
      (await post(body({ ...SAME_PERSON, zip: '10001' }), '?confirmDuplicate=true')).status,
    ).toBe(201);
  });

  it('lets exactly one of two simultaneous identical creates succeed', async () => {
    const payload = body(SAME_PERSON);
    const responses = await Promise.all([post(payload), post(payload)]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expectError(
      responses.find((r) => r.status === 409)!,
      409,
      'DUPLICATE_PATIENT',
    );
    expect((await api.get(`${BASE}/patients`)).body).toMatchObject({ total: 1 });
  });

  it('lets exactly one of two simultaneous confirmed identical creates succeed', async () => {
    await createVia(api, { ...SAME_PERSON, zip: '99501' });
    const payload = body(SAME_PERSON);
    const responses = await Promise.all([
      post(payload, '?confirmDuplicate=true'),
      post(payload, '?confirmDuplicate=true'),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expectError(
      responses.find((r) => r.status === 409)!,
      409,
      'DUPLICATE_PATIENT',
    );
  });
});

describe('on edit', () => {
  it('rejects an edit that makes an exact duplicate, even with confirmDuplicate', async () => {
    const original = await createVia(api, SAME_PERSON);
    const other = await createVia(api, { ...SAME_PERSON, firstName: 'Bea' });
    const error = expectError(
      await patch(other.id, { firstName: 'ann', version: 1 }),
      409,
      'DUPLICATE_PATIENT',
    );
    expect(error.matches).toEqual([original]);
    expectError(
      await patch(other.id, { firstName: 'Ann', version: 1 }, '?confirmDuplicate=true'),
      409,
      'DUPLICATE_PATIENT',
    );
  });

  it('warns for a namesake at another address, and saves when confirmed', async () => {
    const original = await createVia(api, SAME_PERSON);
    const other = await createVia(api, { ...SAME_PERSON, firstName: 'Bea', street1: '9 Oak Ave' });
    const error = expectError(
      await patch(other.id, { firstName: 'Ann', version: 1 }),
      409,
      'POSSIBLE_DUPLICATE',
    );
    expect(error.matches).toEqual([original]);
    const saved = await patch(other.id, { firstName: 'Ann', version: 1 }, '?confirmDuplicate=true');
    expect(saved.status).toBe(200);
    expect((saved.body as Patient).firstName).toBe('Ann');
  });

  it("doesn't match a patient against itself", async () => {
    const patient = await createVia(api, SAME_PERSON);
    expect((await patch(patient.id, { firstName: 'ANN', city: 'Peoria', version: 1 })).status).toBe(
      200,
    );
  });

  it("doesn't re-warn a confirmed namesake when name, DOB and address are unchanged", async () => {
    await createVia(api, SAME_PERSON);
    const created = await post(body({ ...SAME_PERSON, zip: '10001' }), '?confirmDuplicate=true');
    const namesake = created.body as Patient;
    expect(
      (await patch(namesake.id, { status: 'CHURNED', middleName: 'Z', version: 1 })).status,
    ).toBe(200);
    // Changing the address re-runs the check.
    expectError(await patch(namesake.id, { zip: '10002', version: 2 }), 409, 'POSSIBLE_DUPLICATE');
  });

  it('ignores deleted patients', async () => {
    const original = await createVia(api, SAME_PERSON);
    const other = await createVia(api, { ...SAME_PERSON, firstName: 'Bea' });
    await api.delete(`${BASE}/patients/${original.id}`).expect(204);
    expect((await patch(other.id, { firstName: 'Ann', version: 1 })).status).toBe(200);
  });

  it('turns a dedupeKey race on edit into DUPLICATE_PATIENT', async () => {
    const a = await createVia(api, { ...SAME_PERSON, firstName: 'Bea' });
    const b = await createVia(api, { ...SAME_PERSON, firstName: 'Cat' });
    const responses = await Promise.all([
      patch(a.id, { firstName: 'Ann', version: 1 }),
      patch(b.id, { firstName: 'Ann', version: 1 }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expectError(
      responses.find((r) => r.status === 409)!,
      409,
      'DUPLICATE_PATIENT',
    );
  });
});
