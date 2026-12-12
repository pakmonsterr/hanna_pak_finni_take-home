/**
 * Patient request schemas (spec: Validation rules, Input security, Concurrent
 * edits). The API has the final say; the web form uses the same schemas.
 */
import { z } from 'zod';
import {
  FIELD_MAX_LENGTH,
  MIN_DATE_OF_BIRTH,
  PATIENT_STATUSES,
  STATE_CODES,
  ZIP_LENGTH,
} from './constants';
import { todayInLatestZone, type TodayFn } from './dates';
import { optionalText, requiredEnum, requiredText } from './fields';
import { addressProblem, MESSAGES, nameProblem } from './text';

export const PATIENT_MESSAGES = {
  body: 'Request body must be a JSON object',
  status: `Must be one of ${PATIENT_STATUSES.join(', ')}`,
  state: 'Must be a valid 2-letter US state or territory code',
  zip: `Must be ${ZIP_LENGTH} digits`,
  dateFormat: 'Must be a valid date (YYYY-MM-DD)',
  dateTooEarly: 'Must be on or after 01-Jan-1900',
  dateInFuture: "Can't be in the future",
  version: 'Must be a positive whole number',
  noChanges: 'Include at least one field to update',
} as const;

const ZIP_PATTERN = new RegExp(`^[0-9]{${ZIP_LENGTH}}$`);
const isoDate = z.iso.date();

const name = (max: number) => (v: string) => nameProblem(v, max);
const address = (max: number) => (v: string) => addressProblem(v, max);

function dateOfBirthProblem(value: string, today: TodayFn): string | undefined {
  if (!isoDate.safeParse(value).success) return PATIENT_MESSAGES.dateFormat;
  if (value < MIN_DATE_OF_BIRTH) return PATIENT_MESSAGES.dateTooEarly;
  if (value > today()) return PATIENT_MESSAGES.dateInFuture;
  return undefined;
}

/**
 * Builds the patient schemas around a "today" function, which is read on every
 * validation (never once at load). The API uses `todayInLatestZone`; the web
 * form passes `todayInLocalZone`.
 */
export function createPatientSchemas(today: TodayFn) {
  const fields = {
    firstName: requiredText(name(FIELD_MAX_LENGTH.firstName)),
    middleName: optionalText(name(FIELD_MAX_LENGTH.middleName)),
    lastName: requiredText(name(FIELD_MAX_LENGTH.lastName)),
    dateOfBirth: requiredText((v) => dateOfBirthProblem(v, today)),
    status: requiredEnum(PATIENT_STATUSES, PATIENT_MESSAGES.status),
    street1: requiredText(address(FIELD_MAX_LENGTH.street1)),
    street2: optionalText(address(FIELD_MAX_LENGTH.street2)),
    city: requiredText(address(FIELD_MAX_LENGTH.city)),
    state: requiredEnum(STATE_CODES, PATIENT_MESSAGES.state),
    zip: requiredText((v) => (ZIP_PATTERN.test(v) ? undefined : PATIENT_MESSAGES.zip)),
  };

  /** `POST /patients` body: every field, nothing else. */
  const PatientCreateSchema = z.strictObject(fields, { error: PATIENT_MESSAGES.body });

  /**
   * `PATCH /patients/:id` body: any subset of the fields (at least one), plus
   * the `version` the edit started from (D-040). A missing optional field is
   * left unchanged; `null` or an empty string clears it.
   */
  const PatientUpdateSchema = z
    .strictObject(
      {
        ...PatientCreateSchema.partial().shape,
        version: z
          .number({
            error: (issue) =>
              issue.input === undefined ? MESSAGES.required : PATIENT_MESSAGES.version,
          })
          .int(PATIENT_MESSAGES.version)
          .positive(PATIENT_MESSAGES.version),
      },
      { error: PATIENT_MESSAGES.body },
    )
    .refine((body) => Object.keys(body).some((key) => key !== 'version'), {
      message: PATIENT_MESSAGES.noChanges,
    });

  return { PatientCreateSchema, PatientUpdateSchema };
}

/** The API's schemas: "today" is the latest calendar date anywhere on Earth. */
export const { PatientCreateSchema, PatientUpdateSchema } = createPatientSchemas(todayInLatestZone);

/** What a client sends. */
export type PatientCreateInput = z.input<typeof PatientCreateSchema>;
export type PatientUpdateInput = z.input<typeof PatientUpdateSchema>;
/** What the schema returns once validated and normalized. */
export type PatientCreate = z.output<typeof PatientCreateSchema>;
export type PatientUpdate = z.output<typeof PatientUpdateSchema>;

/** `POST` and `PATCH` query string: only `confirmDuplicate=true` is allowed (D-038). */
export const MutationQuerySchema = z
  .strictObject({
    confirmDuplicate: z.literal('true', { error: 'Must be true' }).optional(),
  })
  .transform((query) => ({ confirmDuplicate: query.confirmDuplicate === 'true' }));
export type MutationQuery = z.output<typeof MutationQuerySchema>;
