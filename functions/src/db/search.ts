/**
 * Search patterns for `pattern: { like, ignoreCase: true }` (Postgres ILIKE).
 *
 * Data Connect passes the pattern through as-is, so `%` and `_` would be
 * wildcards and a lone trailing `\` is an error (Part 2a spike). Escaping `\`,
 * `%` and `_` with the default escape character makes every character literal
 * (spec: Input security → SQL injection).
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** A case-insensitive "contains" pattern for literal search text. */
export function containsPattern(text: string): string {
  return `%${escapeLike(text)}%`;
}
