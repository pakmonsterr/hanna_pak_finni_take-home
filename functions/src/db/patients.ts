/**
 * Every database operation the API needs (Part 2a), as typed functions over
 * the predefined Data Connect operations. Rows come back in the API's
 * response shapes (`@fakey/shared` types).
 */
import {
  dedupeKey,
  PATIENT_STATUSES,
  type ListQuery,
  type Patient,
  type PatientCreate,
  type PatientStats,
  type PatientStatus,
  type SortableColumn,
  type StateCode,
  type StatusHistoryEntry,
} from '@fakey/shared';
import { runMutation, runQuery } from './client';
import { translateWriteError } from './errors';
import { formatUuid } from './ids';
import { containsPattern } from './search';

/** A patient row as the operations' `PatientFields` fragment returns it. */
interface PatientRow extends Omit<Patient, 'state'> {
  state: string;
}

/** The editable fields of a patient: what create takes and update replaces. */
export type PatientFields = PatientCreate;

type OrderDirection = 'ASC' | 'DESC';

/** `ListPatients` direction variable for each sortable column. */
const SORT_VARIABLE: Record<SortableColumn, string> = {
  status: 'byStatus',
  lastName: 'byLastName',
  firstName: 'byFirstName',
  middleName: 'byMiddleName',
  dateOfBirth: 'byDateOfBirth',
  street1: 'byStreet1',
  city: 'byCity',
  state: 'byState',
  zip: 'byZip',
  createdAt: 'byCreatedAt',
};

const toPatient = (row: PatientRow): Patient => ({
  ...row,
  id: formatUuid(row.id),
  state: row.state as StateCode,
});

/**
 * The filter variables shared by `ListPatients` and `CountPatients`. A filter
 * that isn't used is left out entirely: Data Connect ignores an omitted
 * variable, but rejects a `like` pattern sent as `null`.
 */
function filterVariables(query: ListQuery) {
  const patternKey = query.searchMode === 'name' ? 'namePattern' : 'addressPattern';
  return {
    ...(query.status === undefined ? {} : { status: query.status }),
    ...(query.search === undefined ? {} : { [patternKey]: containsPattern(query.search) }),
  };
}

/** One page of non-deleted patients plus the total matching the filters. */
export async function listPatients(query: ListQuery): Promise<{ data: Patient[]; total: number }> {
  const filters = filterVariables(query);
  const sort: Record<string, OrderDirection> =
    query.sort === undefined
      ? {}
      : { [SORT_VARIABLE[query.sort]]: query.order === 'desc' ? 'DESC' : 'ASC' };

  const [list, count] = await Promise.all([
    runQuery<{ patients: PatientRow[] }, object>('ListPatients', {
      ...filters,
      ...sort,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    }),
    runQuery<{ patients: { _count: number }[] }, object>('CountPatients', filters),
  ]);
  return { data: list.patients.map(toPatient), total: count.patients[0]?._count ?? 0 };
}

/** Total non-deleted patients and the count per status (every status present). */
export async function getStats(): Promise<PatientStats> {
  const { patients } = await runQuery<
    { patients: { status: PatientStatus; _count: number }[] },
    object
  >('PatientStats', {});
  const byStatus = Object.fromEntries(PATIENT_STATUSES.map((s) => [s, 0])) as Record<
    PatientStatus,
    number
  >;
  for (const group of patients) byStatus[group.status] = group._count;
  return { total: patients.reduce((sum, group) => sum + group._count, 0), byStatus };
}

/** A non-deleted patient, or `null` if it's missing or deleted. */
export async function getPatient(id: string): Promise<Patient | null> {
  const { patients } = await runQuery<{ patients: PatientRow[] }, { id: string }>('GetPatient', {
    id,
  });
  const row = patients[0];
  return row === undefined ? null : toPatient(row);
}

/** Non-deleted patients born on `dateOfBirth`: the duplicate check's candidates (D-044). */
export async function findPatientsByDateOfBirth(dateOfBirth: string): Promise<Patient[]> {
  const { patients } = await runQuery<{ patients: PatientRow[] }, { dateOfBirth: string }>(
    'FindPatientsByDateOfBirth',
    { dateOfBirth },
  );
  return patients.map(toPatient);
}

/** A patient's status history, newest first. */
export async function getStatusHistory(patientId: string): Promise<StatusHistoryEntry[]> {
  const { patientStatusHistories } = await runQuery<
    { patientStatusHistories: StatusHistoryEntry[] },
    { patientId: string }
  >('GetStatusHistory', { patientId });
  return patientStatusHistories.map((entry) => ({ ...entry, id: formatUuid(entry.id) }));
}

/**
 * Creates a patient and its initial history row in one transaction, and
 * returns the new ID. Throws `DuplicateKeyError` if an active patient has the
 * same `dedupeKey`.
 */
export async function createPatient(fields: PatientFields): Promise<string> {
  try {
    const result = await runMutation<{ patient_insert: { id: string } }, object>('CreatePatient', {
      ...fields,
      dedupeKey: dedupeKey(fields),
    });
    return formatUuid(result.patient_insert.id);
  } catch (error) {
    translateWriteError(error);
  }
}

/**
 * Replaces a patient's editable fields if it still has `version` (D-040), and
 * writes a history row when the status changes from `fromStatus`. Throws
 * `EditConflictError` on a stale version (or if the patient was deleted) and
 * `DuplicateKeyError` on a `dedupeKey` clash. Nothing is saved in either case.
 */
export async function updatePatient(
  id: string,
  version: number,
  fromStatus: PatientStatus,
  fields: PatientFields,
): Promise<void> {
  const variables = { id, version, ...fields, dedupeKey: dedupeKey(fields) };
  try {
    if (fields.status === fromStatus) {
      await runMutation('UpdatePatient', variables);
    } else {
      await runMutation('UpdatePatientWithStatusChange', { ...variables, fromStatus });
    }
  } catch (error) {
    translateWriteError(error);
  }
}

/** Soft-deletes a patient. Returns `false` if it was missing or already deleted. */
export async function softDeletePatient(id: string): Promise<boolean> {
  const result = await runMutation<{ patient_updateMany: number }, { id: string }>(
    'SoftDeletePatient',
    { id },
  );
  return result.patient_updateMany > 0;
}
