/**
 * Zod field builders. Each one accepts only a string, normalizes it (NFC and
 * trim, see `text.ts`), then reports the first rule it breaks as one issue
 * with a user-facing message.
 */
import { z } from 'zod';
import { MESSAGES, normalizeText } from './text';

type Problem = (value: string) => string | undefined;

/** `Required` for a missing or null value, `Must be text` for any other non-string. */
const typeError = (issue: { input?: unknown }) =>
  issue.input === undefined || issue.input === null ? MESSAGES.required : MESSAGES.notText;

/** A string, normalized. */
export const text = () => z.string({ error: typeError }).overwrite(normalizeText);

function report(value: string, ctx: z.RefinementCtx<string>, problem: Problem) {
  const message = problem(value);
  if (message !== undefined) ctx.addIssue({ code: 'custom', message, input: value });
}

/** A required, non-empty string that passes `problem`. */
export const requiredText = (problem: Problem) =>
  text().superRefine((value, ctx) => {
    report(value, ctx, (v) => (v === '' ? MESSAGES.required : problem(v)));
  });

/**
 * An optional string that passes `problem` when it has content. Missing, null,
 * empty and whitespace-only values all become `null`.
 */
export const optionalText = (problem: Problem) =>
  text()
    .superRefine((value, ctx) => {
      if (value !== '') report(value, ctx, problem);
    })
    .nullish()
    .transform((value) => (value ? value : null));

/** A required string that must be one of `values` exactly (after trimming). */
export const requiredEnum = <const T extends readonly [string, ...string[]]>(
  values: T,
  message: string,
) => {
  const allowed = new Set<string>(values);
  return requiredText((v) => (allowed.has(v) ? undefined : message)).pipe(z.enum(values));
};
