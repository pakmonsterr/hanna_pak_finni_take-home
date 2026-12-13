/** TanStack Query hooks for the API (spec: Data fetching). */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ListQuery } from '@fakey/shared';
import { api } from './client';

/** Every query about patients starts with this key, so a write can refetch them all. */
export const PATIENTS_KEY = ['patients'] as const;

export function usePatientList(query: ListQuery) {
  return useQuery({
    queryKey: [...PATIENTS_KEY, 'list', query],
    queryFn: ({ signal }) => api.listPatients(query, signal),
    // Keep the current rows on screen while the next page, sort or filter loads.
    placeholderData: keepPreviousData,
  });
}

export function usePatientStats() {
  return useQuery({
    queryKey: [...PATIENTS_KEY, 'stats'],
    queryFn: ({ signal }) => api.getStats(signal),
  });
}

export const patientKey = (id: string) => [...PATIENTS_KEY, 'detail', id] as const;

export function usePatient(id: string | null) {
  return useQuery({
    queryKey: patientKey(id ?? ''),
    queryFn: ({ signal }) => api.getPatient(id ?? '', signal),
    enabled: id !== null,
  });
}

export function usePatientHistory(id: string | null) {
  return useQuery({
    queryKey: [...PATIENTS_KEY, 'history', id ?? ''],
    queryFn: ({ signal }) => api.getHistory(id ?? '', signal),
    enabled: id !== null,
  });
}
