/**
 * Shared injection payload suite (spec: Security tests). The schema tests in
 * `shared/` run these against every field; the API tests (Phase 3) import
 * them from `@fakey/shared/test/payloads` and run them against every endpoint.
 *
 * - `REJECTED_TEXT`: hostile strings that every patient text field must reject.
 * - `SEARCH_LITERAL`: hostile strings that search accepts as literal text
 *   (the API escapes `%` and `_`, and queries are parameterized).
 * - `SEARCH_REJECTED`: strings that even search must reject.
 * - `LITERAL_NAME_TEXT`: SQL-shaped strings made only of characters names
 *   legitimately need (apostrophes, hyphens). They are accepted and must be
 *   stored and returned unchanged, which only parameterized queries make safe.
 * - `WRONG_TYPES`: non-string values for any field.
 * - `EXTRA_FIELDS`: keys that must never be accepted in a request body.
 */

export const SQL_INJECTION = [
  "' OR 1=1 --",
  "' OR '1'='1",
  '" OR ""="',
  '\'; DROP TABLE "Patient"; --',
  "Robert'); DROP TABLE Students;--",
  '\' UNION SELECT * FROM "Patient" --',
  '1; SELECT pg_sleep(5)',
  "admin'/*",
  "' OR 1=1#",
  '1 OR 1=1',
] as const;

export const SCRIPT_INJECTION = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg onload=alert(1)>',
  '"><script>alert(1)</script>',
  '<iframe src="javascript:alert(1)">',
  'javascript:alert(1)',
  '&lt;script&gt;',
  "{{constructor.constructor('alert(1)')()}}",
  '${alert(1)}',
  '\uff1cscript\uff1e',
] as const;

export const CONTROL_CHARACTERS = [
  'a\u0000b',
  'a\u0007b',
  'a\u0008b',
  'a\tb',
  'a\nb',
  'a\u000bb',
  'a\u000cb',
  'a\rb',
  'a\u001bb',
  'a\u007fb',
  'a\u0085b',
  'a\u009fb',
] as const;

/** Invisible or direction-changing characters that aren't control characters. */
export const UNICODE_TRICKS = [
  'a\u200bb',
  'a\u200db',
  'a\u202eb',
  'a\u2066b',
  'a\ufeffb',
  'a\u00a0b',
  'a\u2028b',
] as const;

export const SEARCH_WILDCARDS = [
  '%',
  '_',
  '%%',
  'a%b',
  'a_b',
  '\\',
  '\\%',
  '\\_',
  "%' OR '1'='1",
] as const;

export const MISC_HOSTILE = [
  '%00',
  '${jndi:ldap://example.invalid/a}',
  '__proto__[polluted]',
  'a😀b',
  '1²',
] as const;

export const OVERSIZED = ['a'.repeat(101), 'a'.repeat(10_000), 'a'.repeat(100_000)] as const;

/** Every patient text field rejects all of these. */
export const REJECTED_TEXT: readonly string[] = [
  ...SQL_INJECTION,
  ...SCRIPT_INJECTION,
  ...CONTROL_CHARACTERS,
  ...UNICODE_TRICKS,
  ...SEARCH_WILDCARDS,
  ...MISC_HOSTILE,
  ...OVERSIZED,
];

/** Search accepts these as literal text (they are at most 100 characters). */
export const SEARCH_LITERAL: readonly string[] = [
  ...SQL_INJECTION,
  ...SCRIPT_INJECTION,
  ...UNICODE_TRICKS,
  ...SEARCH_WILDCARDS,
  ...MISC_HOSTILE,
];

/** Search rejects these: control characters and text over 100 characters. */
export const SEARCH_REJECTED: readonly string[] = [...CONTROL_CHARACTERS, ...OVERSIZED];

/** Valid names that look like SQL: accepted, and stored and returned unchanged. */
export const LITERAL_NAME_TEXT = ["O'Brien--", "D'Angelo' -- x", "Ann'-'Marie"] as const;

export const WRONG_TYPES: readonly unknown[] = [
  0,
  12345,
  1.5,
  -1,
  true,
  false,
  [],
  ['Jane'],
  {},
  { $ne: '' },
  { toString: 'x' },
];

/** Keys a client must never be able to set. Values are arbitrary. */
export const EXTRA_FIELDS: readonly Record<string, unknown>[] = [
  { id: '00000000-0000-4000-8000-000000000000' },
  { createdAt: '2020-01-01T00:00:00Z' },
  { updatedAt: '2020-01-01T00:00:00Z' },
  { deletedAt: null },
  { dedupeKey: 'x' },
  { isAdmin: true },
  { firstname: 'lowercase key' },
  { constructor: { prototype: { polluted: true } } },
  JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>,
];
