/**
 * API response types (spec: Endpoints, List parameters, Errors). These are
 * types only: the API builds the responses, and the web app reads them.
 * Timestamps are ISO 8601 strings; dates of birth are `YYYY-MM-DD`.
 */
import type { PageSize, PatientStatus, StateCode } from './constants';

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

/** One row of `GET /patients/:id/history`, newest first. */
export interface StatusHistoryEntry {
  id: string;
  /** `null` for the initial status set on creation. */
  fromStatus: PatientStatus | null;
  toStatus: PatientStatus;
  changedAt: string;
}

/** `GET /patients/:id/history` */
export interface StatusHistoryResponse {
  data: StatusHistoryEntry[];
}
