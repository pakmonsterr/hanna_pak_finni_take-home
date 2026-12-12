/**
 * Duplicate-patient helpers (spec: Duplicate patients, D-038 and D-039).
 *
 * - Match key: first name + last name + date of birth. Middle name is not
 *   part of it.
 * - Address: street 1, street 2, city, state and ZIP. An empty street 2
 *   matches a missing one.
 * - Text is compared after case folding, NFC normalization, trimming and
 *   collapsing each run of whitespace to one space. Case folding is upper- then
 *   lowercasing, so e.g. "Strauß" and "STRAUSS" match.
 */

export interface MatchFields {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
}

export interface AddressFields {
  street1: string;
  street2?: string | null | undefined;
  city: string;
  state: string;
  zip: string;
}

export type DedupeFields = MatchFields & AddressFields;

/** Normalizes one value for comparison. `null` and `undefined` become `''`. */
export function normalizeForMatch(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFC')
    .toUpperCase()
    .toLowerCase()
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Parts are joined as a JSON array so no value can run into the next one
 * (e.g. "ann" + "alee" never equals "anna" + "lee").
 */
const join = (parts: (string | null | undefined)[]) => JSON.stringify(parts.map(normalizeForMatch));

/** Normalized first name + last name + date of birth. */
export function matchKey(patient: MatchFields): string {
  return join([patient.firstName, patient.lastName, patient.dateOfBirth]);
}

/** Normalized street 1, street 2, city, state and ZIP. */
export function addressKey(patient: AddressFields): string {
  return join([patient.street1, patient.street2, patient.city, patient.state, patient.zip]);
}

/**
 * The value of the unique `dedupeKey` column: match key plus address. Two
 * active patients with the same `dedupeKey` are exact duplicates, which the
 * database rejects (D-039).
 */
export function dedupeKey(patient: DedupeFields): string {
  return join([
    patient.firstName,
    patient.lastName,
    patient.dateOfBirth,
    patient.street1,
    patient.street2,
    patient.city,
    patient.state,
    patient.zip,
  ]);
}

export type DuplicateCheck<T> =
  | { kind: 'none' }
  /** Same match key and address: rejected with `DUPLICATE_PATIENT`, never overridable. */
  | { kind: 'exact'; matches: T[] }
  /** Same match key, different address: `POSSIBLE_DUPLICATE`, overridable. */
  | { kind: 'possible'; matches: T[] };

/**
 * Compares a candidate against existing (non-deleted) patients. When editing,
 * pass the edited patient's `id` as `excludeId` so it never matches itself.
 * An exact match wins over possible ones.
 */
export function checkDuplicates<T extends DedupeFields & { id: string }>(
  candidate: DedupeFields,
  existing: readonly T[],
  excludeId?: string,
): DuplicateCheck<T> {
  const key = matchKey(candidate);
  const sameKey = existing.filter((p) => p.id !== excludeId && matchKey(p) === key);
  if (sameKey.length === 0) return { kind: 'none' };

  const address = addressKey(candidate);
  const exact = sameKey.filter((p) => addressKey(p) === address);
  return exact.length > 0
    ? { kind: 'exact', matches: exact }
    : { kind: 'possible', matches: sameKey };
}
