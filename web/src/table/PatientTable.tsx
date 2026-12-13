/**
 * The patient table (spec: Patient table columns, Patient list tools, Toolbar). Search,
 * filter, sort and pagination all run server-side, driven by the table state in the URL.
 */
import { useEffect, useState } from 'react';
import {
  Button,
  Group,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedCallback } from '@mantine/hooks';
import { DataTable } from 'mantine-datatable';
import {
  PAGE_SIZES,
  PATIENT_STATUSES,
  SEARCH_MAX_LENGTH,
  type PageSize,
  type SearchMode,
  type SortableColumn,
} from '@fakey/shared';
import { usePatientList } from '../api/queries';
import { useErrorToast } from '../utils/use-error-toast';
import { useListQuery } from '../state/url-state';
import { STATUS_LABELS } from '../status';
import { COLORS, TABULAR_NUMS } from '../theme';
import { COLUMNS } from './columns';
import { nextSort } from './sort';

const SEARCH_DEBOUNCE_MS = 300;
const STATUS_OPTIONS = PATIENT_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));
const SEARCH_MODE_OPTIONS = [
  { value: 'name', label: 'Names' },
  { value: 'address', label: 'Address' },
];
/** Shown when no column is sorted: matches no column, so every header shows "unsorted". */
const NO_SORT = { columnAccessor: '', direction: 'asc' } as const;

interface PatientTableProps {
  onAddPatient: () => void;
  onOpenPatient: (id: string) => void;
}

export function PatientTable({ onAddPatient, onOpenPatient }: PatientTableProps) {
  const [query, setQuery] = useListQuery();
  const list = usePatientList(query);
  useErrorToast('list-error', list.isError, "Couldn't load patients", () => {
    void list.refetch();
  });

  // The search box shows what's typed right away; the URL follows after the debounce.
  // When the URL's search changes from elsewhere (back button, Clear filters), the box follows.
  const urlSearch = query.search ?? '';
  const [searchText, setSearchText] = useState(urlSearch);
  const [syncedSearch, setSyncedSearch] = useState(urlSearch);
  if (urlSearch !== syncedSearch) {
    setSyncedSearch(urlSearch);
    setSearchText(urlSearch);
  }
  const commitSearch = useDebouncedCallback((text: string) => {
    setQuery({ search: text }, { replace: true });
  }, SEARCH_DEBOUNCE_MS);

  const total = list.data?.total ?? 0;
  const records = list.data?.data ?? [];
  const lastPage = Math.max(1, Math.ceil(total / query.pageSize));
  // A page past the end (e.g. an old link) jumps to the last page.
  const pastTheEnd = list.isSuccess && !list.isPlaceholderData && query.page > lastPage;
  useEffect(() => {
    if (pastTheEnd) setQuery({ page: lastPage }, { replace: true });
  }, [pastTheEnd, lastPage, setQuery]);

  const filtered = query.search !== undefined || query.status !== undefined;
  const clearFilters = () => {
    commitSearch.cancel();
    setQuery({ search: undefined, status: undefined });
  };

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-end">
        <Group align="flex-end">
          <Select
            label="Status"
            placeholder="All statuses"
            data={STATUS_OPTIONS}
            value={query.status ?? null}
            onChange={(value) => setQuery({ status: value ?? undefined })}
            clearable
            w={180}
          />
          <TextInput
            label="Search"
            placeholder={query.searchMode === 'name' ? 'Search names' : 'Search addresses'}
            value={searchText}
            maxLength={SEARCH_MAX_LENGTH}
            onChange={(event) => {
              setSearchText(event.currentTarget.value);
              commitSearch(event.currentTarget.value);
            }}
            w={260}
          />
          <SegmentedControl
            aria-label="Search by"
            data={SEARCH_MODE_OPTIONS}
            value={query.searchMode}
            onChange={(value) => setQuery({ searchMode: value as SearchMode })}
          />
        </Group>
        <Button onClick={onAddPatient}>Add patient</Button>
      </Group>

      {list.isPending ? (
        <Stack gap={6} aria-busy="true" aria-label="Loading patients">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} height={34} />
          ))}
        </Stack>
      ) : (
        <DataTable
          withTableBorder
          borderRadius="md"
          borderColor={COLORS.border}
          rowBorderColor={COLORS.rowDivider}
          highlightOnHover
          highlightOnHoverColor={COLORS.rowHover}
          // Compact: 14px text and about 40px rows.
          fz="sm"
          verticalSpacing={9}
          style={{ fontVariantNumeric: TABULAR_NUMS }}
          styles={{ header: { color: COLORS.textSecondary } }}
          minHeight={240}
          idAccessor="id"
          columns={COLUMNS}
          records={records}
          fetching={list.isFetching && list.isPlaceholderData}
          sortStatus={
            query.sort ? { columnAccessor: query.sort, direction: query.order ?? 'asc' } : NO_SORT
          }
          onSortStatusChange={({ columnAccessor }) => {
            const sort = nextSort(query, columnAccessor as SortableColumn);
            setQuery({ sort });
          }}
          page={query.page}
          onPageChange={(page) => setQuery({ page })}
          totalRecords={total}
          recordsPerPage={query.pageSize}
          recordsPerPageOptions={[...PAGE_SIZES]}
          onRecordsPerPageChange={(size) => setQuery({ pageSize: size as PageSize })}
          recordsPerPageLabel="Rows per page"
          paginationText={({ from, to, totalRecords }) =>
            `${from}–${to} of ${totalRecords.toLocaleString('en-US')}`
          }
          onRowClick={({ record }) => onOpenPatient(record.id)}
          // The library keeps its empty state in the page (only faded out) when there are
          // rows, so it's rendered only when there are none: otherwise its hidden button
          // could still be reached with Tab and read by screen readers.
          emptyState={
            records.length > 0 ? (
              <span />
            ) : (
              <Stack align="center" gap="xs" style={{ pointerEvents: 'auto' }}>
                {filtered ? (
                  <>
                    <Text fw={500}>No patients match</Text>
                    <Button variant="light" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  </>
                ) : (
                  <>
                    <Text fw={500}>No patients yet</Text>
                    <Button variant="light" onClick={onAddPatient}>
                      Add patient
                    </Button>
                  </>
                )}
              </Stack>
            )
          }
        />
      )}
    </Stack>
  );
}
