/**
 * Test-only helpers for the Data Connect emulator. They refuse to run unless
 * the Admin SDK is pointed at the emulator, so a test can never write to
 * production.
 */
import type { PatientCreate } from '@fakey/shared';
import { dataConnect } from '../../src/db/client';

export function assertEmulator(): void {
  if (!process.env.DATA_CONNECT_EMULATOR_HOST) {
    throw new Error(
      'DATA_CONNECT_EMULATOR_HOST is not set. Run tests through `npm test` (firebase emulators:exec).',
    );
  }
}

/** Deletes every row. Ad hoc admin GraphQL, not a deployed operation. */
export async function resetDatabase(): Promise<void> {
  assertEmulator();
  await dataConnect().executeGraphql(
    'mutation Reset { patientFieldChange_deleteMany(all: true) patientStatusHistory_deleteMany(all: true) patient_deleteMany(all: true) }',
  );
}

let counter = 0;

/** A letters-only suffix (names can't contain digits): 1 → "b", 26 → "ba". */
function letters(n: number): string {
  let out = '';
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26);
  } while (n > 0);
  return out;
}

/** A valid, normalized patient. Each call gets a unique last name unless overridden. */
export function patientFields(overrides: Partial<PatientCreate> = {}): PatientCreate {
  counter += 1;
  return {
    firstName: 'Jane',
    middleName: null,
    lastName: `Doe${letters(counter)}`,
    dateOfBirth: '1990-04-15',
    status: 'INQUIRY',
    street1: '123 Main St',
    street2: null,
    city: 'Springfield',
    state: 'IL',
    zip: '62701',
    ...overrides,
  };
}
