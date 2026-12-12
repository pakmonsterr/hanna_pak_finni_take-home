import type { z } from 'zod';
import { validationError, type FieldErrors } from '../src/errors';
import type { PatientCreateInput } from '../src/patient';

/** A valid create body. Each test overrides only what it is about. */
export const validPatient = (overrides: Record<string, unknown> = {}): PatientCreateInput => ({
  firstName: 'Jane',
  middleName: 'Q',
  lastName: 'Smith',
  dateOfBirth: '1988-03-14',
  status: 'ACTIVE',
  street1: '123 Main St',
  street2: 'Apt 4',
  city: 'Springfield',
  state: 'IL',
  zip: '62701',
  ...overrides,
});

/** A copy of `object` without `keys`. */
export function omit(object: object, ...keys: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));
}

/** Field errors for an input, or `undefined` if it is valid. */
export function fieldErrors(schema: z.ZodType, input: unknown): FieldErrors | undefined {
  const result = schema.safeParse(input);
  return result.success ? undefined : validationError(result.error).error.fields;
}

/** The single message for one field, or `undefined` if that field is valid. */
export function errorFor(schema: z.ZodType, input: unknown, field: string): string | undefined {
  return fieldErrors(schema, input)?.[field];
}

/** Every printable ASCII character, space through tilde. */
export const PRINTABLE_ASCII = Array.from({ length: 0x7e - 0x20 + 1 }, (_, i) =>
  String.fromCharCode(0x20 + i),
);

/** Every C0 and C1 control character, plus DEL. */
export const CONTROL_CHARS = [
  ...Array.from({ length: 0x20 }, (_, i) => String.fromCharCode(i)),
  '\u007f',
  ...Array.from({ length: 0x20 }, (_, i) => String.fromCharCode(0x80 + i)),
];

export const NAME_FIELDS = ['firstName', 'middleName', 'lastName'] as const;
export const ADDRESS_TEXT_FIELDS = ['street1', 'street2', 'city'] as const;
export const TEXT_FIELDS = [
  ...NAME_FIELDS,
  'dateOfBirth',
  'status',
  ...ADDRESS_TEXT_FIELDS,
  'state',
  'zip',
] as const;
export const REQUIRED_FIELDS = [
  'firstName',
  'lastName',
  'dateOfBirth',
  'status',
  'street1',
  'city',
  'state',
  'zip',
] as const;
export const OPTIONAL_FIELDS = ['middleName', 'street2'] as const;
