import { useState } from 'react';
import { Container, Stack, Title } from '@mantine/core';
import { PatientDrawer, type DrawerTarget } from './drawer/PatientDrawer';
import { Overview } from './overview/Overview';
import { PatientTable } from './table/PatientTable';

/** The single page (spec: Page layout): title, overview, then the patient table. */
export function App() {
  const [drawer, setDrawer] = useState<DrawerTarget>(null);

  return (
    <Container component="main" fluid py="lg">
      <Stack gap="lg">
        <Title order={1}>Fakey</Title>
        <Overview />
        <PatientTable
          onAddPatient={() => setDrawer({ kind: 'new' })}
          onOpenPatient={(id) => setDrawer({ kind: 'patient', id })}
        />
      </Stack>
      <PatientDrawer target={drawer} onTargetChange={setDrawer} />
    </Container>
  );
}
