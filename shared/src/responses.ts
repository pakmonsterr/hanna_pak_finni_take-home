/**
 * API response types (spec: Endpoints, List parameters, Errors). These are
 * types only: the API builds the responses, and the web app reads them.
 * Timestamps are ISO 8601 strings; dates of birth are `YYYY-MM-DD`.
 */
import type { HistoryField, PageSize, PatientStatus, StateCode } from './constants';

/** One patient, as `GET /patients/:id` and the list return it. */
export interface Patient {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  dateOfBirth: string;
  status: PatientStatus;
  street1: string;
  street2: string | null;
  city: string;
  state: StateCode;
  zip: string;
  createdAt: string;
  updatedAt: string;
  /** Sent back on `PATCH` for optimistic locking (D-040). */
  version: number;
}

/** `GET /patients` */
export interface PatientListResponse {
  data: Patient[];
  total: number;
  page: number;
  pageSize: PageSize;
}

/** `GET /patients/stats` */
export interface PatientStats {
  total: number;
  byStatus: Record<PatientStatus, number>;
}

/** One field an edit changed. Dates of birth are `YYYY-MM-DD`; `null` is an empty optional field. */
export interface FieldChange {
  field: HistoryField;
  from: string | null;
  to: string | null;
}

/**
 * One entry of `GET /patients/:id/history`: everything one save changed,
 * newest first. `changedAt` is unique per patient, so it identifies the entry.
 */
export interface PatientHistoryEntry {
  changedAt: string;
  /** The status change, if any. `from` is `null` for the status set on creation. */
  status: { from: PatientStatus | null; to: PatientStatus } | null;
  /** Other fields changed, in `HISTORY_FIELDS` order. Empty on creation. */
  changes: FieldChange[];
}

/** `GET /patients/:id/history` */
export interface PatientHistoryResponse {
  data: PatientHistoryEntry[];
}
