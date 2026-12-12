/**
 * Property-based test (spec: Security tests): any valid patient is created,
 * then fetched, and comes back exactly as the shared schema normalized it.
 */
import { PATIENT_STATUSES, PatientCreateSchema, STATE_CODES, type Patient } from '@fakey/shared';
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { BASE, client } from '../support/api';
import { resetDatabase } from '../support/emulator';

const api = client();
beforeAll(resetDatabase);

const LETTERS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZéñøßŁЖΩ美ʻ'];
const letter = fc.constantFrom(...LETTERS);
const text = (chars: string, max: number, anchor = letter) =>
  fc
    .tuple(
      fc.array(fc.oneof({ weight: 5, arbitrary: letter }, fc.constantFrom(...chars)), {
        maxLength: max - 1,
      }),
      anchor,
    )
    .map(([rest, first]) => ` ${first}${rest.join('')} `);
const name = (max: number) => text(" -'.", max);
const address = (max: number) =>
  text("0123456789 .,#-'/", max, fc.oneof(letter, fc.constantFrom(...'0123456789')));

const patientArb = fc.record({
  firstName: name(25),
  middleName: fc.option(name(25), { nil: null }),
  lastName: name(25),
  dateOfBirth: fc
    .date({
      min: new Date('1900-01-01T00:00:00Z'),
      max: new Date('2025-12-31T00:00:00Z'),
      noInvalidDate: true,
    })
    .map((d) => d.toISOString().slice(0, 10)),
  status: fc.constantFrom(...PATIENT_STATUSES),
  street1: address(100),
  street2: fc.option(address(100), { nil: null }),
  city: address(50),
  state: fc.constantFrom(...STATE_CODES),
  zip: fc.stringMatching(/^[0-9]{5}$/),
});

describe('valid patients round-trip unchanged', () => {
  it('create → get returns the normalized input', async () => {
    await fc.assert(
      fc.asyncProperty(patientArb, async (input) => {
        const expected = PatientCreateSchema.parse(input);
        const created = await api.post(`${BASE}/patients?confirmDuplicate=true`).send(input);
        // A generated exact duplicate is the only allowed refusal.
        if (created.status === 409) return;
        expect(created.status).toBe(201);
        const fetched = (await api.get(`${BASE}/patients/${(created.body as Patient).id}`))
          .body as Patient;
        expect(fetched).toMatchObject(expected);
        expect(JSON.stringify(fetched)).not.toMatch(/[<>]/);
      }),
      { numRuns: 150 },
    );
  });
});
