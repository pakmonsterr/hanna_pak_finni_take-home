/**
 * The side drawer (spec: Side drawer, Patient operations): view a patient with their status
 * history, edit or delete them, or add a new one. Closing or cancelling with unsaved changes
 * asks first.
 */
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Button, Drawer, Group, Modal, Skeleton, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Patient } from '@fakey/shared';
import { api, ApiRequestError } from '../api/client';
import { PATIENTS_KEY, usePatient } from '../api/queries';
import { COLORS } from '../theme';
import { fullName } from './form-values';
import { PatientDetails } from './PatientDetails';
import { PatientForm } from './PatientForm';

/** What the drawer shows: a new patient, or an existing one by ID. */
export type DrawerTarget = { kind: 'new' } | { kind: 'patient'; id: string } | null;

interface PatientDrawerProps {
  target: DrawerTarget;
  onTargetChange: (target: DrawerTarget) => void;
}

/** Where to go once the provider agrees to discard their edits. */
type PendingLeave = 'close' | 'view';

/** Modals sit above the drawer (both default to z-index 200). */
const MODAL_Z = 300;

export function PatientDrawer({ target, onTargetChange }: PatientDrawerProps) {
  const queryClient = useQueryClient();
  const patientId = target?.kind === 'patient' ? target.id : null;
  const patient = usePatient(patientId);
  /** The patient as the edit started, or null when not editing. */
  const [editing, setEditing] = useState<Patient | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<PendingLeave | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const onDirtyChange = useCallback((value: boolean) => setDirty(value), []);
  const formOpen = target?.kind === 'new' || editing !== null;

  const leave = (to: PendingLeave) => {
    setPendingLeave(null);
    setEditing(null);
    setDirty(false);
    if (to === 'close') onTargetChange(null);
  };
  const requestLeave = (to: PendingLeave) => {
    if (formOpen && dirty) setPendingLeave(to);
    else leave(to);
  };

  const remove = useMutation({
    mutationFn: (id: string) => api.deletePatient(id),
    onSuccess: (_, id) => {
      setConfirmDelete(false);
      onTargetChange(null);
      // Drop the deleted patient's detail and history instead of refetching them (a 404).
      const aboutPatient = (q: { queryKey: readonly unknown[] }) => q.queryKey.includes(id);
      queryClient.removeQueries({ queryKey: PATIENTS_KEY, predicate: aboutPatient });
      void queryClient.invalidateQueries({
        queryKey: PATIENTS_KEY,
        predicate: (q) => !aboutPatient(q),
      });
      notifications.show({ color: COLORS.success, message: 'Patient deleted' });
    },
    onError: (error) => {
      setConfirmDelete(false);
      notifications.show({
        color: 'red',
        title: "Couldn't delete the patient",
        message: error.message,
      });
    },
  });

  const reload = async () => {
    const latest = await patient.refetch();
    if (latest.data) {
      setDirty(false);
      setEditing(latest.data);
    }
  };

  let title = 'Patient';
  if (target?.kind === 'new') title = 'Add patient';
  else if (editing) title = 'Edit patient';
  else if (patient.data) title = fullName(patient.data);

  let body: ReactNode = null;
  if (target?.kind === 'new') {
    body = (
      <PatientForm
        onSaved={(saved) => {
          setDirty(false);
          onTargetChange({ kind: 'patient', id: saved.id });
        }}
        onCancel={() => requestLeave('close')}
        onDirtyChange={onDirtyChange}
      />
    );
  } else if (editing) {
    body = (
      <PatientForm
        key={editing.version}
        patient={editing}
        onSaved={() => leave('view')}
        onCancel={() => requestLeave('view')}
        onDirtyChange={onDirtyChange}
        onReload={() => void reload()}
      />
    );
  } else if (patient.data) {
    body = (
      <PatientDetails
        patient={patient.data}
        onEdit={() => setEditing(patient.data)}
        onDelete={() => setConfirmDelete(true)}
      />
    );
  } else if (patient.isError) {
    const notFound = patient.error instanceof ApiRequestError && patient.error.status === 404;
    body = (
      <Alert color="red" title={notFound ? 'Patient not found' : "Couldn't load the patient"}>
        {notFound ? (
          <Text size="sm">This patient no longer exists.</Text>
        ) : (
          <Button size="xs" onClick={() => void patient.refetch()}>
            Retry
          </Button>
        )}
      </Alert>
    );
  } else if (patientId) {
    body = (
      <Stack>
        <Skeleton height={24} />
        <Skeleton height={160} />
      </Stack>
    );
  }

  const deleteName = patient.data ? `${patient.data.firstName} ${patient.data.lastName}` : '';

  return (
    <>
      <Drawer
        opened={target !== null}
        onClose={() => requestLeave('close')}
        closeOnEscape={pendingLeave === null && !confirmDelete}
        position="right"
        size="lg"
        title={title}
        closeButtonProps={{ 'aria-label': 'Close' }}
      >
        {body}
      </Drawer>

      <Modal
        opened={pendingLeave !== null}
        onClose={() => setPendingLeave(null)}
        title="Discard unsaved changes?"
        closeButtonProps={{ 'aria-label': 'Close' }}
        zIndex={MODAL_Z}
        centered
      >
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setPendingLeave(null)}>
            Keep editing
          </Button>
          <Button color="red" onClick={() => pendingLeave && leave(pendingLeave)}>
            Discard
          </Button>
        </Group>
      </Modal>

      <Modal
        opened={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${deleteName}?`}
        closeButtonProps={{ 'aria-label': 'Close' }}
        zIndex={MODAL_Z}
        centered
      >
        <Text size="sm" mb="md">
          The patient will be removed from the list.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button
            color="red"
            loading={remove.isPending}
            onClick={() => patientId && remove.mutate(patientId)}
          >
            Delete
          </Button>
        </Group>
      </Modal>
    </>
  );
}
