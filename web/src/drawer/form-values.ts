/** The patient form's values and how they map to API bodies (spec: Forms, Concurrent edits). */
import type { Patient, PatientCreateInput, PatientUpdateInput } from '@fakey/shared';

/** Every field as a string; empty means "not filled in" (or "none" for the optional ones). */
export type PatientFormValues = {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  status: string;
  street1: string;
  street2: string;
  city: string;
  state: string;
  zip: string;
};

export const FORM_FIELDS = [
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
] as const satisfies readonly (keyof PatientFormValues)[];

export const EMPTY_FORM: PatientFormValues = {
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  status: '',
  street1: '',
  street2: '',
  city: '',
  state: '',
  zip: '',
};

export function toFormValues(patient: Patient): PatientFormValues {
  return {
    firstName: patient.firstName,
    middleName: patient.middleName ?? '',
    lastName: patient.lastName,
    dateOfBirth: patient.dateOfBirth,
    status: patient.status,
    street1: patient.street1,
    street2: patient.street2 ?? '',
    city: patient.city,
    state: patient.state,
    zip: patient.zip,
  };
}

/** `POST` body: every field. The API normalizes (trims, empty optional → `null`). */
export function toCreateBody(values: PatientFormValues): PatientCreateInput {
  return values;
}

/**
 * `PATCH` body: only the fields that differ from where the edit started, plus that
 * `version` (D-040). An emptied optional field is sent as `''`, which clears it.
 * Returns `null` when nothing changed.
 */
export function toUpdateBody(
  initial: PatientFormValues,
  values: PatientFormValues,
  version: number,
): PatientUpdateInput | null {
  const changed: Record<string, string> = {};
  for (const field of FORM_FIELDS) {
    if (values[field] !== initial[field]) changed[field] = values[field];
  }
  if (Object.keys(changed).length === 0) return null;
  return { ...changed, version };
}

export const fullName = (p: Pick<Patient, 'firstName' | 'middleName' | 'lastName'>) =>
  [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
