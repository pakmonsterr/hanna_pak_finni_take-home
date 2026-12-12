/**
 * Character rules for free-text fields (spec: Input security, D-018).
 *
 * Every text value is normalized the same way before it is checked:
 * 1. Unicode NFC, so "é" typed as one code point or as "e" plus a combining
 *    accent is stored identically (and duplicates still match).
 * 2. Trimmed of surrounding whitespace.
 *
 * Each `*Problem` function returns the first rule a normalized value breaks,
 * as a user-facing message, or `undefined` if the value is valid.
 */

/** NFC-normalizes and trims a string. Applied to every text input. */
export function normalizeText(value: string): string {
  return value.normalize('NFC').trim();
}

/** Length in Unicode code points, so a letter outside the BMP counts once. */
export function codePointLength(value: string): number {
  return [...value].length;
}

/** C0 and C1 control characters, including tab, newline and NUL. */
const CONTROL_CHARACTER = /\p{Cc}/u;

/**
 * Names: letters (each optionally followed by combining marks), the ASCII
 * space, hyphen, apostrophe and period.
 */
const NAME_CHARACTERS = /^(?:\p{L}\p{M}*|[ .'-])+$/u;
const HAS_LETTER = /\p{L}/u;

/**
 * Street and city: letters (each optionally followed by combining marks),
 * ASCII digits, the ASCII space and `. , # - ' /`.
 */
const ADDRESS_CHARACTERS = /^(?:\p{L}\p{M}*|[0-9 .,#'/-])+$/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}0-9]/u;

export const MESSAGES = {
  required: 'Required',
  notText: 'Must be text',
  controlCharacters: 'Must not contain control characters',
  nameCharacters: 'Can only contain letters, spaces, hyphens, apostrophes and periods',
  nameNeedsLetter: 'Must contain at least one letter',
  addressCharacters: "Can only contain letters, numbers, spaces and . , # - ' /",
  addressNeedsLetterOrDigit: 'Must contain at least one letter or number',
  tooLong: (max: number) => `Must be ${max} characters or fewer`,
} as const;

function lengthOrControlProblem(value: string, max: number): string | undefined {
  if (codePointLength(value) > max) return MESSAGES.tooLong(max);
  if (CONTROL_CHARACTER.test(value)) return MESSAGES.controlCharacters;
  return undefined;
}

/** Problem with a non-empty, normalized name, if any. */
export function nameProblem(value: string, max: number): string | undefined {
  return (
    lengthOrControlProblem(value, max) ??
    (NAME_CHARACTERS.test(value) ? undefined : MESSAGES.nameCharacters) ??
    (HAS_LETTER.test(value) ? undefined : MESSAGES.nameNeedsLetter)
  );
}

/** Problem with a non-empty, normalized street or city, if any. */
export function addressProblem(value: string, max: number): string | undefined {
  return (
    lengthOrControlProblem(value, max) ??
    (ADDRESS_CHARACTERS.test(value) ? undefined : MESSAGES.addressCharacters) ??
    (HAS_LETTER_OR_DIGIT.test(value) ? undefined : MESSAGES.addressNeedsLetterOrDigit)
  );
}

/** Problem with normalized search text, if any. Any other character is literal text. */
export function searchProblem(value: string, max: number): string | undefined {
  return lengthOrControlProblem(value, max);
}
