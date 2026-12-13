/**
 * Typed client for the REST API (spec: Endpoints, Errors). Every failure becomes an
 * `ApiRequestError`, carrying the API's `{ error: { code, message, fields?, matches? } }`
 * body when the response had one.
 */
import type {
  ApiErrorBody,
  ListQuery,
  Patient,
  PatientCreateInput,
  PatientListResponse,
  PatientStats,
  PatientUpdateInput,
  PatientHistoryResponse,
} from '@fakey/shared';
import { DEFAULT_PAGE_SIZE, ERROR_CODES } from '@fakey/shared';

export const API_BASE = '/api/v1';

export class ApiRequestError extends Error {
  /** HTTP status, or 0 when the request never got a response. */
  readonly status: number;
  /** The API's error body, or `null` if the response wasn't in the API's error shape. */
  readonly body: ApiErrorBody | null;

  constructor(status: number, body: ApiErrorBody | null, message?: string) {
    super(message ?? body?.message ?? `Request failed (${status})`);
    this.name = 'ApiRequestError';
    this.status = status;
    this.body = body;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const { code, message } = value as Record<string, unknown>;
  return (
    typeof code === 'string' &&
    (ERROR_CODES as readonly string[]).includes(code) &&
    typeof message === 'string'
  );
}

/** Pulls the API's error body out of a failed response, if it has one. */
async function readErrorBody(response: Response): Promise<ApiErrorBody | null> {
  try {
    const json: unknown = await response.json();
    const error = (json as { error?: unknown } | null)?.error;
    return isApiErrorBody(error) ? error : null;
  } catch {
    return null; // Not JSON, e.g. the platform's HTML 400 page.
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiRequestError(0, null, "Couldn't reach the server");
  }
  if (!response.ok) {
    throw new ApiRequestError(response.status, await readErrorBody(response));
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Query string for `GET /patients`. Defaults are left out to keep URLs short. */
export function listQueryString(query: ListQuery): string {
  const params = new URLSearchParams();
  if (query.search !== undefined) params.set('search', query.search);
  if (query.searchMode !== 'name') params.set('searchMode', query.searchMode);
  if (query.status !== undefined) params.set('status', query.status);
  if (query.sort !== undefined) {
    params.set('sort', query.sort);
    params.set('order', query.order ?? 'asc');
  }
  if (query.page !== 1) params.set('page', String(query.page));
  if (query.pageSize !== DEFAULT_PAGE_SIZE) params.set('pageSize', String(query.pageSize));
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** `?confirmDuplicate=true` overrides a `POSSIBLE_DUPLICATE` warning (D-038). */
const confirmQuery = (confirmDuplicate: boolean) =>
  confirmDuplicate ? '?confirmDuplicate=true' : '';

export const api = {
  listPatients: (query: ListQuery, signal?: AbortSignal) =>
    request<PatientListResponse>(`/patients${listQueryString(query)}`, signal ? { signal } : {}),
  getStats: (signal?: AbortSignal) =>
    request<PatientStats>('/patients/stats', signal ? { signal } : {}),
  getPatient: (id: string, signal?: AbortSignal) =>
    request<Patient>(`/patients/${encodeURIComponent(id)}`, signal ? { signal } : {}),
  getHistory: (id: string, signal?: AbortSignal) =>
    request<PatientHistoryResponse>(
      `/patients/${encodeURIComponent(id)}/history`,
      signal ? { signal } : {},
    ),
  createPatient: (body: PatientCreateInput, confirmDuplicate = false) =>
    request<Patient>(`/patients${confirmQuery(confirmDuplicate)}`, json('POST', body)),
  updatePatient: (id: string, body: PatientUpdateInput, confirmDuplicate = false) =>
    request<Patient>(
      `/patients/${encodeURIComponent(id)}${confirmQuery(confirmDuplicate)}`,
      json('PATCH', body),
    ),
  deletePatient: (id: string) =>
    request<void>(`/patients/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
