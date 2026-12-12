/** The ten table columns, in the spec's order (spec: Patient table columns). */
import { Badge } from '@mantine/core';
import type { DataTableColumn } from 'mantine-datatable';
import type { Patient } from '@fakey/shared';
import { formatDate } from '../utils/format-date';
import { STATUS_COLORS, STATUS_LABELS } from '../status';

/** Long unbroken text (e.g. a 100-character street) wraps instead of widening the table. */
const wrapAnywhere = (text: string) => <span style={{ overflowWrap: 'anywhere' }}>{text}</span>;

const BASE_COLUMNS: DataTableColumn<Patient>[] = [
  {
    accessor: 'status',
    title: 'Status',
    width: 130,
    render: ({ status }) => (
      <Badge color={STATUS_COLORS[status]} variant="light">
        {STATUS_LABELS[status]}
      </Badge>
    ),
  },
  { accessor: 'lastName', title: 'Last name' },
  { accessor: 'firstName', title: 'First name' },
  { accessor: 'middleName', title: 'Middle name', render: ({ middleName }) => middleName ?? '' },
  {
    accessor: 'dateOfBirth',
    title: 'Date of birth',
    render: ({ dateOfBirth }) => formatDate(dateOfBirth),
  },
  {
    accessor: 'street1',
    title: 'Street',
    width: 280,
    render: ({ street1, street2 }) => wrapAnywhere(street2 ? `${street1}, ${street2}` : street1),
  },
  { accessor: 'city', title: 'City', width: 180, render: ({ city }) => wrapAnywhere(city) },
  { accessor: 'state', title: 'State' },
  { accessor: 'zip', title: 'ZIP' },
  { accessor: 'createdAt', title: 'Date added', render: ({ createdAt }) => formatDate(createdAt) },
];

/** Every column sorts; its accessor is also its `sort` value in the API. */
export const COLUMNS: DataTableColumn<Patient>[] = BASE_COLUMNS.map((column) => ({
  ...column,
  sortable: true,
}));
