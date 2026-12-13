/**
 * Part 2a integration tests: every database operation, run against the Data
 * Connect emulator through the same Admin SDK calls the API makes.
 */
import { PATIENT_STATUSES, type ListQuery, type Patient, type SortableColumn } from '@fakey/shared';
import { LITERAL_NAME_TEXT } from '@fakey/shared/test/payloads';
import { beforeEach, describe, expect, it } from 'vitest';
import { DuplicateKeyError, EditConflictError } from '../../src/db/errors';
import { isUuid } from '../../src/db/ids';
import {
  createPatient,
  findPatientsByDateOfBirth,
  getPatient,
  getStats,
  getPatientHistory,
  listPatients,
  softDeletePatient,
  updatePatient,
  type PatientFields,
} from '../../src/db/patients';
import { patientFields, resetDatabase } from '../support/emulator';

const query = (overrides: Partial<ListQuery> = {}): ListQuery => ({
  searchMode: 'name',
  page: 1,
  pageSize: 25,
  ...overrides,
});

async function create(overrides: Partial<PatientFields> = {}): Promise<Patient> {
  const id = await createPatient(patientFields(overrides));
  const patient = await getPatient(id);
  if (patient === null) throw new Error('created patient not found');
  return patient;
}

const fieldsOf = (p: Patient): PatientFields => ({
  firstName: p.firstName,
  middleName: p.middleName,
  lastName: p.lastName,
  dateOfBirth: p.dateOfBirth,
  status: p.status,
  street1: p.street1,
  street2: p.street2,
  city: p.city,
  state: p.state,
  zip: p.zip,
});

const ids = (patients: Patient[]) => patients.map((p) => p.id);
const lastNames = (patients: Patient[]) => patients.map((p) => p.lastName);

beforeEach(resetDatabase);

describe('create and get', () => {
  it('stores every field and returns it with server-set values', async () => {
    const fields = patientFields({
      firstName: 'José',
      middleName: 'Zoë',
      lastName: "O'Brien-Smith",
      dateOfBirth: '1900-01-01',
      status: 'ONBOARDING',
      street1: '1 Elm St.',
      street2: 'Apt #4/B',
      city: "Coeur d'Alene",
      state: 'PR',
      zip: '00601',
    });
    const id = await createPatient(fields);
    expect(isUuid(id)).toBe(true);
    expect(id).toBe(id.toLowerCase());

    const patient = await getPatient(id);
    expect(patient).toMatchObject({ ...fields, id, version: 1 });
    expect(Date.parse(patient!.createdAt)).not.toBeNaN();
    expect(patient!.updatedAt).toBe(patient!.createdAt);
  });

  it('stores null optional fields as null', async () => {
    const patient = await create({ middleName: null, street2: null });
    expect(patient.middleName).toBeNull();
    expect(patient.street2).toBeNull();
  });

  it('accepts an uppercase ID', async () => {
    const patient = await create();
    expect((await getPatient(patient.id.toUpperCase()))?.id).toBe(patient.id);
  });

  it('returns null for a missing patient', async () => {
    expect(await getPatient('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('writes the initial status history row', async () => {
    const patient = await create({ status: 'ACTIVE' });
    const history = await getPatientHistory(patient.id);
    expect(history).toEqual([
      { changedAt: patient.createdAt, status: { from: null, to: 'ACTIVE' }, changes: [] },
    ]);
  });

  it('stores SQL-shaped names unchanged', async () => {
    for (const text of LITERAL_NAME_TEXT) {
      const patient = await create({ lastName: text });
      expect(patient.lastName).toBe(text);
    }
  });
});

describe('dedupeKey (D-039)', () => {
  it('rejects an exact duplicate, even with different case, spacing or middle name', async () => {
    await create({ firstName: 'Ann', lastName: 'Strauß', middleName: 'Lee' });
    await expect(
      createPatient(
        patientFields({
          firstName: 'ANN',
          lastName: 'STRAUSS',
          middleName: 'Kay',
          street1: '123  main st',
        }),
      ),
    ).rejects.toBeInstanceOf(DuplicateKeyError);
  });

  it('treats a different address as a different key', async () => {
    await create({ firstName: 'Ann', lastName: 'Smith' });
    await expect(
      createPatient(patientFields({ firstName: 'Ann', lastName: 'Smith', zip: '62702' })),
    ).resolves.toBeTypeOf('string');
  });

  it('lets exactly one of two simultaneous identical creates succeed', async () => {
    const fields = patientFields();
    const results = await Promise.allSettled([createPatient(fields), createPatient(fields)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected');
    expect(rejected?.reason).toBeInstanceOf(DuplicateKeyError);
    expect((await listPatients(query())).total).toBe(1);
    // The failed create's history row was rolled back with it.
    const [winner] = (await listPatients(query())).data;
    expect(await getPatientHistory(winner!.id)).toHaveLength(1);
  });

  it('lets a deleted patient be added again', async () => {
    const fields = patientFields();
    const id = await createPatient(fields);
    expect(await softDeletePatient(id)).toBe(true);
    await expect(createPatient(fields)).resolves.not.toBe(id);
  });

  it('rejects an edit that would duplicate another patient', async () => {
    const a = await create({ firstName: 'Ann', lastName: 'Smith' });
    const b = await create({ firstName: 'Bea', lastName: 'Smith' });
    await expect(
      updatePatient(b.id, b.version, fieldsOf(b), { ...fieldsOf(a), middleName: 'X' }),
    ).rejects.toBeInstanceOf(DuplicateKeyError);
    expect(await getPatient(b.id)).toEqual(b);
  });
});

describe('update (D-040)', () => {
  it('replaces the fields, bumps version and updatedAt, keeps createdAt', async () => {
    const patient = await create();
    const next = { ...fieldsOf(patient), firstName: 'Janet', middleName: 'Q', street2: 'Unit 2' };
    await updatePatient(patient.id, 1, fieldsOf(patient), next);

    const updated = await getPatient(patient.id);
    expect(updated).toMatchObject({ ...next, version: 2, createdAt: patient.createdAt });
    expect(Date.parse(updated!.updatedAt)).toBeGreaterThan(Date.parse(patient.updatedAt));
  });

  it('clears optional fields set to null', async () => {
    const patient = await create({ middleName: 'Q', street2: 'Unit 2' });
    await updatePatient(patient.id, 1, fieldsOf(patient), {
      ...fieldsOf(patient),
      middleName: null,
      street2: null,
    });
    expect(await getPatient(patient.id)).toMatchObject({ middleName: null, street2: null });
  });

  it('goes up by 1 on each update', async () => {
    const patient = await create();
    for (let version = 1; version <= 3; version += 1) {
      const current = await getPatient(patient.id);
      await updatePatient(patient.id, version, fieldsOf(current!), {
        ...fieldsOf(current!),
        city: `City${'x'.repeat(version)}`,
      });
    }
    expect((await getPatient(patient.id))?.version).toBe(4);
  });

  it('writes a status history row only when the status changes', async () => {
    const patient = await create({ status: 'INQUIRY' });
    const step = async (version: number, change: Partial<PatientFields>) => {
      const current = fieldsOf((await getPatient(patient.id))!);
      await updatePatient(patient.id, version, current, { ...current, ...change });
    };
    await step(1, { city: 'Peoria' });
    await step(2, { status: 'ACTIVE' });
    await step(3, { status: 'CHURNED' });
    await step(4, { status: 'ACTIVE' });

    const history = await getPatientHistory(patient.id);
    expect(history.map((h) => h.status && [h.status.from, h.status.to])).toEqual([
      ['CHURNED', 'ACTIVE'],
      ['ACTIVE', 'CHURNED'],
      ['INQUIRY', 'ACTIVE'],
      null,
      [null, 'INQUIRY'],
    ]);
  });

  it('logs every other changed field, old and new, as one entry per save (D-051)', async () => {
    const patient = await create({ status: 'INQUIRY', middleName: null, city: 'Austin' });
    await updatePatient(patient.id, 1, fieldsOf(patient), {
      ...fieldsOf(patient),
      zip: '73301',
      city: 'Dallas',
      middleName: 'Ann',
      dateOfBirth: '1990-02-03',
      status: 'ACTIVE',
    });
    const updated = (await getPatient(patient.id))!;

    const [latest, first] = await getPatientHistory(patient.id);
    expect(latest).toEqual({
      changedAt: updated.updatedAt,
      status: { from: 'INQUIRY', to: 'ACTIVE' },
      changes: [
        { field: 'middleName', from: null, to: 'Ann' },
        { field: 'dateOfBirth', from: patient.dateOfBirth, to: '1990-02-03' },
        { field: 'city', from: 'Austin', to: 'Dallas' },
        { field: 'zip', from: patient.zip, to: '73301' },
      ],
    });
    expect(first?.status).toEqual({ from: null, to: 'INQUIRY' });

    // Clearing an optional field logs it, and a save that changes nothing logs nothing.
    await updatePatient(patient.id, 2, fieldsOf(updated), {
      ...fieldsOf(updated),
      middleName: null,
    });
    const cleared = (await getPatient(patient.id))!;
    await updatePatient(patient.id, 3, fieldsOf(cleared), fieldsOf(cleared));
    const history = await getPatientHistory(patient.id);
    expect(history).toHaveLength(3);
    expect(history[0]).toEqual({
      changedAt: cleared.updatedAt,
      status: null,
      changes: [{ field: 'middleName', from: 'Ann', to: null }],
    });
  });

  it('rejects a stale version and changes nothing', async () => {
    const patient = await create();
    await updatePatient(patient.id, 1, fieldsOf(patient), { ...fieldsOf(patient), city: 'Peoria' });
    const current = await getPatient(patient.id);

    await expect(
      updatePatient(patient.id, 1, fieldsOf(patient), { ...fieldsOf(patient), status: 'ACTIVE' }),
    ).rejects.toBeInstanceOf(EditConflictError);
    expect(await getPatient(patient.id)).toEqual(current);
    expect(await getPatientHistory(patient.id)).toHaveLength(2);
  });

  it('lets exactly one of two simultaneous edits with the same version succeed', async () => {
    const patient = await create({ status: 'INQUIRY' });
    const results = await Promise.allSettled([
      updatePatient(patient.id, 1, fieldsOf(patient), { ...fieldsOf(patient), status: 'ACTIVE' }),
      updatePatient(patient.id, 1, fieldsOf(patient), { ...fieldsOf(patient), status: 'CHURNED' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')?.reason).toBeInstanceOf(EditConflictError);
    expect((await getPatient(patient.id))?.version).toBe(2);
    expect(await getPatientHistory(patient.id)).toHaveLength(2);
  });

  it('rejects an update to a deleted patient', async () => {
    const patient = await create();
    await softDeletePatient(patient.id);
    await expect(
      updatePatient(patient.id, 2, fieldsOf(patient), fieldsOf(patient)),
    ).rejects.toBeInstanceOf(EditConflictError);
  });

  it('passes unexpected database errors through', async () => {
    const patient = await create();
    await expect(
      updatePatient('not-a-uuid', 1, fieldsOf(patient), fieldsOf(patient)),
    ).rejects.toThrow(/invalid UUID/i);
  });
});

describe('soft delete', () => {
  it('hides the patient everywhere and keeps its history', async () => {
    const patient = await create({ status: 'ACTIVE' });
    const other = await create({ status: 'ACTIVE' });
    expect(await softDeletePatient(patient.id)).toBe(true);

    expect(await getPatient(patient.id)).toBeNull();
    expect(ids((await listPatients(query())).data)).toEqual([other.id]);
    expect((await listPatients(query({ search: patient.lastName }))).total).toBe(0);
    expect(await findPatientsByDateOfBirth(patient.dateOfBirth)).toEqual([other]);
    expect((await getStats()).byStatus.ACTIVE).toBe(1);
    expect(await getPatientHistory(patient.id)).toHaveLength(1);
  });

  it('returns false for a missing or already deleted patient', async () => {
    const patient = await create();
    expect(await softDeletePatient(patient.id)).toBe(true);
    expect(await softDeletePatient(patient.id)).toBe(false);
    expect(await softDeletePatient('00000000-0000-4000-8000-000000000000')).toBe(false);
  });
});

describe('findPatientsByDateOfBirth', () => {
  it('returns the non-deleted patients born that day', async () => {
    const a = await create({ dateOfBirth: '2001-02-03' });
    const b = await create({ dateOfBirth: '2001-02-03', firstName: 'Ann' });
    await create({ dateOfBirth: '2001-02-04' });
    const found = await findPatientsByDateOfBirth('2001-02-03');
    expect(ids(found).sort()).toEqual([a.id, b.id].sort());
  });
});

describe('stats', () => {
  it('reports zero for every status when empty', async () => {
    expect(await getStats()).toEqual({
      total: 0,
      byStatus: { INQUIRY: 0, ONBOARDING: 0, ACTIVE: 0, CHURNED: 0 },
    });
  });

  it('counts non-deleted patients per status', async () => {
    await create({ status: 'ACTIVE' });
    await create({ status: 'ACTIVE' });
    await create({ status: 'CHURNED' });
    expect(await getStats()).toEqual({
      total: 3,
      byStatus: { INQUIRY: 0, ONBOARDING: 0, ACTIVE: 2, CHURNED: 1 },
    });
  });
});

describe('list: filters and search', () => {
  it('filters by status, with the total for the filter', async () => {
    const active = await create({ status: 'ACTIVE' });
    await create({ status: 'INQUIRY' });
    const result = await listPatients(query({ status: 'ACTIVE' }));
    expect(ids(result.data)).toEqual([active.id]);
    expect(result.total).toBe(1);
  });

  it('searches first, middle and last name in name mode, case-insensitively', async () => {
    const first = await create({ firstName: 'Zelda', lastName: 'Aaa' });
    const middle = await create({ middleName: 'Zelma', lastName: 'Bbb' });
    const last = await create({ lastName: 'Mazel' });
    await create({ lastName: 'Ccc', city: 'Zelton' });

    const result = await listPatients(query({ search: 'ZEL' }));
    expect(ids(result.data).sort()).toEqual([first.id, middle.id, last.id].sort());
    expect(result.total).toBe(3);
  });

  it('searches street 1, street 2, city, state and ZIP in address mode', async () => {
    const street1 = await create({ street1: '9 Quill Rd' });
    const street2 = await create({ street2: 'Quill Suite' });
    const city = await create({ city: 'Quillville' });
    const state = await create({ state: 'WY', city: 'Cody' });
    const zip = await create({ zip: '82414' });
    await create({ lastName: 'Quill' });

    const byText = await listPatients(query({ searchMode: 'address', search: 'quill' }));
    expect(ids(byText.data).sort()).toEqual([street1.id, street2.id, city.id].sort());
    const byState = await listPatients(query({ searchMode: 'address', search: 'wy' }));
    expect(ids(byState.data)).toEqual([state.id]);
    const byZip = await listPatients(query({ searchMode: 'address', search: '8241' }));
    expect(ids(byZip.data)).toEqual([zip.id]);
  });

  it('matches accented letters case-insensitively', async () => {
    const patient = await create({ firstName: 'Émile' });
    expect(ids((await listPatients(query({ search: 'émi' }))).data)).toEqual([patient.id]);
  });

  it("treats ' % _ and \\ as literal text", async () => {
    const apostrophe = await create({ lastName: "O'Hara" });
    const percent = await create({ street1: '50% Off Ln' });
    const underscore = await create({ street1: 'A_B Way' });
    await create({ street1: '500 Off Ln' });
    await create({ street1: 'AxB Way' });

    const search = async (text: string, searchMode: 'name' | 'address') =>
      ids((await listPatients(query({ search: text, searchMode }))).data);

    expect(await search("o'h", 'name')).toEqual([apostrophe.id]);
    expect(await search('0%', 'address')).toEqual([percent.id]);
    expect(await search('A_B', 'address')).toEqual([underscore.id]);
    expect(await search('%', 'address')).toEqual([percent.id]);
    expect(await search('_', 'address')).toEqual([underscore.id]);
    expect(await search('\\', 'address')).toEqual([]);
    expect(await search('\\%', 'address')).toEqual([]);
    expect(await search("' OR 1=1 --", 'name')).toEqual([]);
  });

  it('combines search with the status filter', async () => {
    const match = await create({ lastName: 'Kayak', status: 'ACTIVE' });
    await create({ lastName: 'Kayaks', status: 'CHURNED' });
    const result = await listPatients(query({ search: 'kayak', status: 'ACTIVE' }));
    expect(ids(result.data)).toEqual([match.id]);
    expect(result.total).toBe(1);
  });
});

describe('list: order and pagination', () => {
  it('defaults to newest first', async () => {
    const a = await create();
    const b = await create();
    const c = await create();
    expect(ids((await listPatients(query())).data)).toEqual([c.id, b.id, a.id]);
  });

  it('pages with offset and limit, keeping the total', async () => {
    const created: Patient[] = [];
    for (let i = 0; i < 30; i += 1) created.push(await create());
    const newestFirst = ids(created).reverse();

    const page1 = await listPatients(query({ page: 1, pageSize: 25 }));
    const page2 = await listPatients(query({ page: 2, pageSize: 25 }));
    const page3 = await listPatients(query({ page: 3, pageSize: 25 }));
    expect(ids(page1.data)).toEqual(newestFirst.slice(0, 25));
    expect(ids(page2.data)).toEqual(newestFirst.slice(25));
    expect(page3.data).toEqual([]);
    expect([page1.total, page2.total, page3.total]).toEqual([30, 30, 30]);
  });

  // Three patients whose values differ in every sortable column, in a
  // different order per column. Text is all the same case: the emulator sorts
  // byte-wise (C collation), production may not.
  const SORT_ROWS: Partial<PatientFields>[] = [
    {
      status: 'ACTIVE',
      lastName: 'Bravo',
      firstName: 'Cleo',
      middleName: 'Ava',
      dateOfBirth: '1980-05-05',
      street1: '2 B St',
      city: 'Austin',
      state: 'TX',
      zip: '73301',
    },
    {
      status: 'INQUIRY',
      lastName: 'Charlie',
      firstName: 'Alma',
      middleName: 'Cora',
      dateOfBirth: '1970-01-01',
      street1: '3 C St',
      city: 'Boston',
      state: 'MA',
      zip: '02108',
    },
    {
      status: 'CHURNED',
      lastName: 'Alpha',
      firstName: 'Bea',
      middleName: 'Bree',
      dateOfBirth: '1990-09-09',
      street1: '1 A St',
      city: 'Chicago',
      state: 'IL',
      zip: '60601',
    },
  ];

  // Status sorts in the enum's declared order, not alphabetically.
  const enumRank = (p: Patient) => PATIENT_STATUSES.indexOf(p.status);
  const compare = (column: SortableColumn) => (a: Patient, b: Patient) =>
    column === 'status'
      ? enumRank(a) - enumRank(b)
      : String(a[column]) < String(b[column])
        ? -1
        : String(a[column]) > String(b[column])
          ? 1
          : 0;

  const COLUMNS: SortableColumn[] = [
    'status',
    'lastName',
    'firstName',
    'middleName',
    'dateOfBirth',
    'street1',
    'city',
    'state',
    'zip',
    'createdAt',
  ];

  for (const column of COLUMNS) {
    it(`sorts by ${column} in both directions`, async () => {
      const created: Patient[] = [];
      for (const row of SORT_ROWS) created.push(await create(row));
      const asc = [...created].sort(compare(column));

      const ascending = await listPatients(query({ sort: column, order: 'asc' }));
      const descending = await listPatients(query({ sort: column, order: 'desc' }));
      expect(lastNames(ascending.data)).toEqual(lastNames(asc));
      expect(lastNames(descending.data)).toEqual(lastNames([...asc].reverse()));
    });
  }

  it('puts empty middle names last ascending and first descending', async () => {
    const empty = await create({ middleName: null });
    const named = await create({ middleName: 'Ava' });
    expect(ids((await listPatients(query({ sort: 'middleName', order: 'asc' }))).data)).toEqual([
      named.id,
      empty.id,
    ]);
    expect(ids((await listPatients(query({ sort: 'middleName', order: 'desc' }))).data)).toEqual([
      empty.id,
      named.id,
    ]);
  });

  it('breaks ties by newest first', async () => {
    const a = await create({ status: 'ACTIVE' });
    const b = await create({ status: 'ACTIVE' });
    expect(ids((await listPatients(query({ sort: 'status', order: 'asc' }))).data)).toEqual([
      b.id,
      a.id,
    ]);
  });
});
