/** The drawer's view mode: details and status history, newest first (spec: Side drawer). */
import { Badge, Button, Group, SimpleGrid, Skeleton, Stack, Text, Title } from '@mantine/core';
import type { Patient } from '@fakey/shared';
import { usePatientHistory } from '../api/queries';
import { STATUS_COLORS, STATUS_LABELS } from '../status';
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
        <Badge color={STATUS_COLORS[patient.status]}>{STATUS_LABELS[patient.status]}</Badge>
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

      <Title order={4}>Status history</Title>
      {history.isPending && <Skeleton height={60} />}
      {history.isError && (
        <Group gap="xs">
          <Text size="sm" c="red">
            Couldn&apos;t load the status history.
          </Text>
          <Button size="xs" variant="subtle" onClick={() => void history.refetch()}>
            Retry
          </Button>
        </Group>
      )}
      {history.data && (
        <Stack gap={4} component="ul" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {history.data.data.map((entry) => (
            <Group key={entry.id} component="li" gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed" w={100}>
                {formatDate(entry.changedAt)}
              </Text>
              <Text size="sm">
                {entry.fromStatus
                  ? `${STATUS_LABELS[entry.fromStatus]} → ${STATUS_LABELS[entry.toStatus]}`
                  : `Added as ${STATUS_LABELS[entry.toStatus]}`}
              </Text>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
