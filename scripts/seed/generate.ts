/**
 * Seed data generator (spec: Seed data). Faker with a fixed seed, plus
 * hand-written edge cases that guarantee every row of the coverage table.
 * The output depends only on the seed and "today" (the latest date of birth).
 */
import { base, en, en_US, Faker } from '@faker-js/faker';
import {
  matchKey,
  MIN_DATE_OF_BIRTH,
  PatientCreateSchema,
  STATE_CODES,
  todayInLocalZone,
  type PatientCreateInput,
  type PatientStatus,
} from '@fakey/shared';

export const SEED = 20261212;

export interface SeedPatient {
  /** The body of the `POST`. Its status is the first step of `statuses`. */
  patient: PatientCreateInput;
  /** Status on create, then each status it's `PATCH`ed to, in order. */
  statuses: PatientStatus[];
  /** Soft-deleted after creation. */
  deleted: boolean;
  /** Created with `?confirmDuplicate=true` (an intended namesake). */
  confirmDuplicate: boolean;
}

export interface SeedOptions {
  total: number;
  deleted: number;
  /** "Today" as `YYYY-MM-DD`; the latest date of birth. */
  today?: string;
}

export const FULL: SeedOptions = { total: 1000, deleted: 20 };
export const SMALL: SeedOptions = { total: 50, deleted: 2 };

/** About 50% Active, 20% Onboarding, 15% Inquiry, 15% Churned. */
const STATUS_SHARE: [PatientStatus, number][] = [
  ['ACTIVE', 0.5],
  ['ONBOARDING', 0.2],
  ['INQUIRY', 0.15],
  ['CHURNED', 0.15],
];

/** The path to each final status, for patients whose history is shown in full. */
const PROGRESSION: Record<PatientStatus, PatientStatus[]> = {
  INQUIRY: ['INQUIRY'],
  ONBOARDING: ['INQUIRY', 'ONBOARDING'],
  ACTIVE: ['INQUIRY', 'ONBOARDING', 'ACTIVE'],
  CHURNED: ['INQUIRY', 'ONBOARDING', 'ACTIVE', 'CHURNED'],
};

/** Share of patients that move through their progression instead of starting at their final status. */
const PROGRESSION_SHARE = 0.25;

/** Hand-written edge cases (statuses are filled in later). */
function edgeCases(today: string): PatientCreateInput[] {
  const home = { street1: '12 Elm St', city: 'Springfield', state: 'IL', zip: '62701' } as const;
  const p = (fields: Partial<PatientCreateInput>): PatientCreateInput => ({
    firstName: 'Ann',
    lastName: 'Lee',
    dateOfBirth: '1985-06-15',
    status: 'ACTIVE',
    ...home,
    ...fields,
  });
  return [
    // Shortest and longest names, longest middle name.
    p({
      firstName: 'A',
      lastName: 'O',
      street1: '1 Short Way',
      zip: '02134',
      state: 'MA',
      city: 'Boston',
    }),
    p({
      firstName: 'Bartholomew-Maximilianoss', // 25
      middleName: 'Christopher-Alexandersson', // 25
      lastName: 'Vanderbilt-Montgomeryshir', // 25
      street1: '200 Long Name Rd',
    }),
    // Name characters.
    p({
      firstName: 'José',
      lastName: 'García',
      street1: '8 Plaza Ct',
      city: 'San Juan',
      state: 'PR',
      zip: '00901',
    }),
    p({ firstName: 'Zoë', lastName: 'Smith-Jones', street1: '44 Oak Ave' }),
    p({ firstName: 'Liam', lastName: "O'Brien", middleName: 'J.', street1: '9 Harbor Rd' }),
    p({
      firstName: 'Mary',
      lastName: 'St. John',
      street1: '310 Pine St',
      zip: '06103',
      state: 'CT',
      city: 'Hartford',
    }),
    // Longest street 1, street 2 and city.
    p({
      firstName: 'Grace',
      lastName: 'Holloway',
      street1: `12345 ${'Long'.repeat(21)} Boulevard`, // 100
      street2: `Unit ${'9'.repeat(95)}`, // 100
      city: `${'Llanfair'.repeat(6)}gw`, // 50
    }),
    // Date of birth boundaries.
    p({
      firstName: 'Edith',
      lastName: 'Oldham',
      dateOfBirth: MIN_DATE_OF_BIRTH,
      street1: '1 Century Ln',
    }),
    p({ firstName: 'Noah', lastName: 'Newman', dateOfBirth: today, street1: '2 Cradle Ct' }),
    // Namesakes: same name and DOB, different addresses (the second needs confirmDuplicate).
    p({ firstName: 'John', lastName: 'Smith', dateOfBirth: '1970-01-01', street1: '100 Main St' }),
    p({
      firstName: 'John',
      lastName: 'Smith',
      dateOfBirth: '1970-01-01',
      street1: '742 Evergreen Ter',
      city: 'Shelbyville',
    }),
    // Twins: same last name, DOB and address, different first names.
    p({
      firstName: 'Ella',
      lastName: 'Park',
      dateOfBirth: '2012-04-03',
      street1: '55 Twin Oaks Dr',
      street2: 'Apt 2',
    }),
    p({
      firstName: 'Ethan',
      lastName: 'Park',
      dateOfBirth: '2012-04-03',
      street1: '55 Twin Oaks Dr',
      street2: 'Apt 2',
    }),
  ];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const isoFromDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** Builds the seed data set. Same options, same output. */
export function generateSeed(options: SeedOptions): SeedPatient[] {
  const today = options.today ?? todayInLocalZone();
  const faker = new Faker({ locale: [en_US, en, base] });
  faker.seed(SEED);

  const edges = edgeCases(today);
  const patients: PatientCreateInput[] = [...edges];
  const seenMatch = new Set(patients.map(matchKey));
  const firstDay = dayNumber(MIN_DATE_OF_BIRTH);
  const lastDay = dayNumber(today);

  for (let i = 0; patients.length < options.total; i++) {
    const p: PatientCreateInput = {
      firstName: faker.person.firstName(),
      middleName:
        faker.helpers.maybe(() => faker.person.middleName(), { probability: 0.4 }) ?? null,
      lastName: faker.person.lastName(),
      dateOfBirth: isoFromDay(faker.number.int({ min: firstDay, max: lastDay })),
      status: 'ACTIVE',
      street1: faker.location.streetAddress(),
      street2:
        faker.helpers.maybe(() => faker.location.secondaryAddress(), { probability: 0.3 }) ?? null,
      city: faker.location.city(),
      // Cycle through every code so each appears at least once.
      state: STATE_CODES[i % STATE_CODES.length] ?? 'CA',
      zip: faker.location.zipCode('#####'),
    };
    // Skip accidental namesakes and names the schema rejects; only the edge cases are deliberate.
    if (seenMatch.has(matchKey(p)) || !PatientCreateSchema.safeParse(p).success) continue;
    seenMatch.add(matchKey(p));
    patients.push(p);
  }

  // Final statuses in exact proportions, shuffled across patients.
  const finals: PatientStatus[] = STATUS_SHARE.flatMap(([status, share]) =>
    Array<PatientStatus>(Math.round(share * patients.length)).fill(status),
  );
  while (finals.length < patients.length) finals.push('ACTIVE');
  const shuffled = faker.helpers.shuffle(finals.slice(0, patients.length));

  // Delete random patients, but never an edge case.
  const deletable = faker.helpers.shuffle(
    patients.map((_, i) => i).filter((i) => i >= edges.length),
  );
  const deleted = new Set(deletable.slice(0, options.deleted));

  const created = new Set<string>();
  return patients.map((patient, i) => {
    // A later patient with an earlier one's name and DOB is an intended namesake.
    const key = matchKey(patient);
    const confirmDuplicate = created.has(key);
    created.add(key);
    const final = shuffled[i] ?? 'ACTIVE';
    const statuses = faker.datatype.boolean(PROGRESSION_SHARE) ? PROGRESSION[final] : [final];
    const first = statuses[0] ?? final;
    const record: PatientCreateInput = { ...patient, status: first };
    const parsed = PatientCreateSchema.safeParse(record);
    if (!parsed.success) {
      throw new Error(`Seed patient ${i} is invalid: ${JSON.stringify(parsed.error.issues)}`);
    }
    return {
      patient: record,
      statuses,
      deleted: deleted.has(i),
      confirmDuplicate,
    };
  });
}
