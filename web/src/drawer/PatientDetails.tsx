/** The drawer's view mode: details and history, newest first (spec: Side drawer). */
import { Button, Group, SimpleGrid, Skeleton, Stack, Text, Title } from '@mantine/core';
import type { HistoryField, Patient, PatientHistoryEntry } from '@fakey/shared';
import { usePatientHistory } from '../api/queries';
import { STATUS_LABELS } from '../status';
import { StatusBadge } from '../StatusBadge';
import { formatDate } from '../utils/format-date';

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm">{value || '—'}</Text>
    </div>
  );
}

const FIELD_LABELS: Record<HistoryField, string> = {
  firstName: 'First name',
  middleName: 'Middle name',
  lastName: 'Last name',
  dateOfBirth: 'Date of birth',
  street1: 'Street 1',
  street2: 'Street 2',
  city: 'City',
  state: 'State',
  zip: 'ZIP',
};

function showValue(field: HistoryField, value: string | null): string {
  if (!value) return '—';
  return field === 'dateOfBirth' ? formatDate(value) : value;
}

/** One line per change in a save: the status first, then each other field (D-051). */
function describe(entry: PatientHistoryEntry): string[] {
  const lines: string[] = [];
  if (entry.status) {
    const { from, to } = entry.status;
    lines.push(
      from ? `${STATUS_LABELS[from]} → ${STATUS_LABELS[to]}` : `Added as ${STATUS_LABELS[to]}`,
    );
  }
  for (const { field, from, to } of entry.changes) {
    lines.push(`${FIELD_LABELS[field]}: ${showValue(field, from)} → ${showValue(field, to)}`);
  }
  return lines;
}

interface PatientDetailsProps {
  patient: Patient;
  onEdit: () => void;
  onDelete: () => void;
}

export function PatientDetails({ patient, onEdit, onDelete }: PatientDetailsProps) {
  const history = usePatientHistory(patient.id);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <StatusBadge status={patient.status} />
        <Group gap="xs">
          <Button variant="default" onClick={onEdit}>
            Edit
          </Button>
          <Button color="red" variant="light" onClick={onDelete}>
            Delete
          </Button>
        </Group>
      </Group>
      <SimpleGrid cols={2} spacing="sm">
        <Field label="First name" value={patient.firstName} />
        <Field label="Middle name" value={patient.middleName} />
        <Field label="Last name" value={patient.lastName} />
        <Field label="Date of birth" value={formatDate(patient.dateOfBirth)} />
        <Field label="Street 1" value={patient.street1} />
        <Field label="Street 2" value={patient.street2} />
        <Field label="City" value={patient.city} />
        <Field label="State" value={patient.state} />
        <Field label="ZIP" value={patient.zip} />
        <Field label="Date added" value={formatDate(patient.createdAt)} />
      </SimpleGrid>

      <Title order={3} size="h4">
        History
      </Title>
      {history.isPending && <Skeleton height={60} />}
      {history.isError && (
        <Group gap="xs">
          <Text size="sm" c="red">
            Couldn&apos;t load the history.
          </Text>
          <Button size="xs" variant="subtle" onClick={() => void history.refetch()}>
            Retry
          </Button>
        </Group>
      )}
      {history.data && (
        <Stack gap={4} component="ul" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {history.data.data.map((entry) => (
            <Group key={entry.changedAt} component="li" gap="xs" wrap="nowrap" align="flex-start">
              <Text size="sm" c="dimmed" w={100} style={{ flexShrink: 0 }}>
                {formatDate(entry.changedAt)}
              </Text>
              <Stack gap={0}>
                {describe(entry).map((line) => (
                  <Text key={line} size="sm">
                    {line}
                  </Text>
                ))}
              </Stack>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
