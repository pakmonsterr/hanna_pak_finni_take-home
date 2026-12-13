/**
 * Create and edit rules on top of the database layer: the duplicate check
 * (D-038, D-039) and optimistic locking (D-040).
 */
import {
  addressKey,
  checkDuplicates,
  matchKey,
  type Patient,
  type PatientCreate,
  type PatientUpdate,
} from '@fakey/shared';
import { DuplicateKeyError, EditConflictError } from '../db/errors';
import * as db from '../db/patients';
import { duplicatePatient, editConflict, notFound, possibleDuplicate } from '../http/errors';

/**
 * Throws `409 DUPLICATE_PATIENT` for an exact duplicate (never overridable),
 * or `409 POSSIBLE_DUPLICATE` for a namesake at another address unless the
 * client confirmed it.
 */
async function assertNotDuplicate(
  candidate: PatientCreate,
  confirmDuplicate: boolean,
  excludeId?: string,
): Promise<void> {
  const existing = await db.findPatientsByDateOfBirth(candidate.dateOfBirth);
  const check = checkDuplicates(candidate, existing, excludeId);
  if (check.kind === 'exact') throw duplicatePatient(check.matches);
  if (check.kind === 'possible' && !confirmDuplicate) throw possibleDuplicate(check.matches);
}

/** Reads back a patient the API just wrote. */
async function reload(id: string): Promise<Patient> {
  const patient = await db.getPatient(id);
  // Deleted between the write and this read.
  if (patient === null) throw notFound();
  return patient;
}

export async function createPatient(
  fields: PatientCreate,
  confirmDuplicate: boolean,
): Promise<Patient> {
  await assertNotDuplicate(fields, confirmDuplicate);
  try {
    return await reload(await db.createPatient(fields));
  } catch (error) {
    // Two identical creates raced past the check; the unique dedupeKey caught it (D-039).
    if (error instanceof DuplicateKeyError) throw duplicatePatient();
    throw error;
  }
}

export const editableFields = (patient: Patient): PatientCreate => ({
  firstName: patient.firstName,
  middleName: patient.middleName,
  lastName: patient.lastName,
  dateOfBirth: patient.dateOfBirth,
  status: patient.status,
  street1: patient.street1,
  street2: patient.street2,
  city: patient.city,
  state: patient.state,
  zip: patient.zip,
});

/**
 * Applies a PATCH. Fields left out keep their value. The duplicate check runs
 * only if the normalized name + date of birth or the address changed, so an
 * edit to a confirmed namesake (e.g. a status change) doesn't warn again.
 */
export async function updatePatient(
  id: string,
  update: PatientUpdate,
  confirmDuplicate: boolean,
): Promise<Patient> {
  const current = await db.getPatient(id);
  if (current === null) throw notFound();
  const { version, ...changes } = update;
  if (version !== current.version) throw editConflict();

  // A field left out of the PATCH keeps its value (JSON can't send undefined,
  // but the parsed type allows it).
  const sent = Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  ) as Partial<PatientCreate>;
  const next: PatientCreate = { ...editableFields(current), ...sent };
  const identityChanged =
    matchKey(next) !== matchKey(current) || addressKey(next) !== addressKey(current);
  if (identityChanged) await assertNotDuplicate(next, confirmDuplicate, id);

  try {
    await db.updatePatient(id, version, editableFields(current), next);
  } catch (error) {
    if (error instanceof EditConflictError) throw editConflict();
    if (error instanceof DuplicateKeyError) throw duplicatePatient();
    throw error;
  }
  return reload(id);
}
