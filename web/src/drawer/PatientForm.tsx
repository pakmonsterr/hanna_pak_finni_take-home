/**
 * The create / edit form (spec: Forms, Side drawer, Duplicate patients, Concurrent edits).
 * Validated with the shared Zod schemas (today in the provider's local time zone); the API's
 * field errors, duplicate responses and edit conflicts are shown in place.
 */
import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  List,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import {
  createPatientSchemas,
  MIN_DATE_OF_BIRTH,
  PATIENT_STATUSES,
  STATE_CODES,
  todayInLocalZone,
  type Patient,
  type PatientCreateInput,
  type PatientUpdateInput,
} from '@fakey/shared';
import { api, ApiRequestError } from '../api/client';
import { PATIENTS_KEY, patientKey } from '../api/queries';
import { STATUS_LABELS } from '../status';
import { COLORS } from '../theme';
import { formatDate } from '../utils/format-date';
import { parseDateInput } from '../utils/parse-date';
import {
  EMPTY_FORM,
  fullName,
  toCreateBody,
  toFormValues,
  toUpdateBody,
  type PatientFormValues,
} from './form-values';

const { PatientCreateSchema } = createPatientSchemas(todayInLocalZone);
const STATUS_OPTIONS = PATIENT_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));
const STATE_OPTIONS = [...STATE_CODES];

/** A save the API refused in a way the provider has to act on. */
type Problem =
  | { kind: 'possible-duplicate'; matches: Patient[] }
  | { kind: 'duplicate'; matches: Patient[] }
  | { kind: 'conflict' };

type SaveBody =
  | { kind: 'create'; body: PatientCreateInput }
  | { kind: 'update'; id: string; body: PatientUpdateInput };

interface PatientFormProps {
  /** The patient being edited, as the edit started; absent when adding. */
  patient?: Patient;
  onSaved: (patient: Patient) => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
  /** Reloads the latest version of the patient after an edit conflict. */
  onReload?: () => void;
}

function addressLine(p: Patient) {
  return [p.street1, p.street2, p.city, `${p.state} ${p.zip}`].filter(Boolean).join(', ');
}

function Matches({ matches }: { matches: Patient[] }) {
  if (matches.length === 0) return null;
  return (
    <List size="sm" mt="xs">
      {matches.map((m) => (
        <List.Item key={m.id}>
          {fullName(m)}, born {formatDate(m.dateOfBirth)}, {addressLine(m)}
        </List.Item>
      ))}
    </List>
  );
}

export function PatientForm({
  patient,
  onSaved,
  onCancel,
  onDirtyChange,
  onReload,
}: PatientFormProps) {
  const queryClient = useQueryClient();
  const initialValues = patient ? toFormValues(patient) : EMPTY_FORM;
  const form = useForm<PatientFormValues>({
    initialValues,
    validate: zod4Resolver(PatientCreateSchema, { errorPriority: 'first' }),
    validateInputOnBlur: true,
  });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [lastBody, setLastBody] = useState<SaveBody | null>(null);

  const dirty = form.isDirty();
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const save = useMutation({
    mutationFn: ({ body, confirm }: { body: SaveBody; confirm: boolean }) =>
      body.kind === 'create'
        ? api.createPatient(body.body, confirm)
        : api.updatePatient(body.id, body.body, confirm),
    onSuccess: (saved) => {
      queryClient.setQueryData(patientKey(saved.id), saved);
      void queryClient.invalidateQueries({ queryKey: PATIENTS_KEY });
      notifications.show({ color: COLORS.success, message: 'Patient saved' });
      onDirtyChange(false);
      onSaved(saved);
    },
    onError: (error) => {
      const body = error instanceof ApiRequestError ? error.body : null;
      switch (body?.code) {
        case 'VALIDATION_ERROR':
          if (body.fields) form.setErrors(body.fields);
          break;
        case 'POSSIBLE_DUPLICATE':
          setProblem({ kind: 'possible-duplicate', matches: body.matches ?? [] });
          break;
        case 'DUPLICATE_PATIENT':
          setProblem({ kind: 'duplicate', matches: body.matches ?? [] });
          break;
        case 'EDIT_CONFLICT':
          setProblem({ kind: 'conflict' });
          break;
        default:
          notifications.show({
            color: 'red',
            title: "Couldn't save the patient",
            message: error.message,
          });
      }
    },
  });

  const submit = form.onSubmit((values) => {
    let body: SaveBody;
    if (patient) {
      const update = toUpdateBody(initialValues, values, patient.version);
      if (!update) return onSaved(patient);
      body = { kind: 'update', id: patient.id, body: update };
    } else {
      body = { kind: 'create', body: toCreateBody(values) };
    }
    setProblem(null);
    setLastBody(body);
    save.mutate({ body, confirm: false });
  });

  const saveAnyway = () => {
    if (!lastBody) return;
    setProblem(null);
    save.mutate({ body: lastBody, confirm: true });
  };

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="sm">
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
          <TextInput label="First name" withAsterisk {...form.getInputProps('firstName')} />
          <TextInput label="Middle name" {...form.getInputProps('middleName')} />
          <TextInput label="Last name" withAsterisk {...form.getInputProps('lastName')} />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <DateInput
            label="Date of birth"
            withAsterisk
            placeholder="DD-MMM-YYYY"
            valueFormat={formatDate}
            dateParser={parseDateInput}
            minDate={MIN_DATE_OF_BIRTH}
            maxDate={todayInLocalZone()}
            defaultLevel="decade"
            {...form.getInputProps('dateOfBirth')}
            value={form.values.dateOfBirth || null}
            onChange={(value: string | null) => form.setFieldValue('dateOfBirth', value ?? '')}
          />
          <Select
            label="Status"
            withAsterisk
            data={STATUS_OPTIONS}
            allowDeselect={false}
            {...form.getInputProps('status')}
            value={form.values.status || null}
            onChange={(value: string | null) => form.setFieldValue('status', value ?? '')}
          />
        </SimpleGrid>
        <TextInput label="Street 1" withAsterisk {...form.getInputProps('street1')} />
        <TextInput label="Street 2" {...form.getInputProps('street2')} />
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
          <TextInput label="City" withAsterisk {...form.getInputProps('city')} />
          <Select
            label="State"
            withAsterisk
            data={STATE_OPTIONS}
            searchable
            selectFirstOptionOnChange
            autoSelectOnBlur
            allowDeselect={false}
            nothingFoundMessage="No matching state"
            {...form.getInputProps('state')}
            value={form.values.state || null}
            onChange={(value: string | null) => form.setFieldValue('state', value ?? '')}
          />
          <TextInput label="ZIP" withAsterisk inputMode="numeric" {...form.getInputProps('zip')} />
        </SimpleGrid>

        {problem?.kind === 'possible-duplicate' && (
          <Alert color="yellow" title="Possible duplicate">
            <Text size="sm">
              A patient with this name and date of birth already exists at a different address.
            </Text>
            <Matches matches={problem.matches} />
            <Group mt="sm">
              <Button size="xs" onClick={saveAnyway} loading={save.isPending}>
                Save anyway
              </Button>
              <Button size="xs" variant="default" onClick={() => setProblem(null)}>
                Cancel
              </Button>
            </Group>
          </Alert>
        )}
        {problem?.kind === 'duplicate' && (
          <Alert color="red" title="This patient already exists">
            <Text size="sm">A patient with the same name, date of birth and address exists.</Text>
            <Matches matches={problem.matches} />
          </Alert>
        )}
        {problem?.kind === 'conflict' && (
          <Alert color="red" title="This patient was changed by someone else">
            <Text size="sm">
              Reload to see the latest version. Your unsaved edits will be lost.
            </Text>
            <Button size="xs" mt="sm" onClick={onReload}>
              Reload
            </Button>
          </Alert>
        )}

        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={save.isPending}
            disabled={problem?.kind === 'possible-duplicate' || problem?.kind === 'conflict'}
          >
            Save
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
