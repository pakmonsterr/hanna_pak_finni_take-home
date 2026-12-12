import { useState } from 'react';
import { Container, Drawer, Stack, Text, Title } from '@mantine/core';
import { Overview } from './overview/Overview';
import { PatientTable } from './table/PatientTable';

/** What the drawer shows: a new patient, or an existing one by ID. */
type DrawerTarget = { kind: 'new' } | { kind: 'patient'; id: string } | null;

/** The single page (spec: Page layout): title, overview, then the patient table. */
export function App() {
  const [drawer, setDrawer] = useState<DrawerTarget>(null);

  return (
    <Container fluid py="lg">
      <Stack gap="lg">
        <Title order={1}>Fakey</Title>
        <Overview />
        <PatientTable
          onAddPatient={() => setDrawer({ kind: 'new' })}
          onOpenPatient={(id) => setDrawer({ kind: 'patient', id })}
        />
      </Stack>
      {/* Stub until Part 5a builds the patient drawer. */}
      <Drawer
        opened={drawer !== null}
        onClose={() => setDrawer(null)}
        position="right"
        title={drawer?.kind === 'new' ? 'Add patient' : 'Patient'}
      >
        {drawer?.kind === 'patient' && <Text size="sm">Patient {drawer.id}</Text>}
      </Drawer>
    </Container>
  );
}
