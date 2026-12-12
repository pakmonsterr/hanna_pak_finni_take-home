/** Status labels and colors, shared by the donut and the table badges (spec: Display). */
import type { MantineColor } from '@mantine/core';
import type { PatientStatus } from '@fakey/shared';

export const STATUS_LABELS: Record<PatientStatus, string> = {
  INQUIRY: 'Inquiry',
  ONBOARDING: 'Onboarding',
  ACTIVE: 'Active',
  CHURNED: 'Churned',
};

/** Placeholder colors until theming (`docs/plans/UI-theming.md`). */
export const STATUS_COLORS: Record<PatientStatus, MantineColor> = {
  INQUIRY: 'blue',
  ONBOARDING: 'yellow',
  ACTIVE: 'green',
  CHURNED: 'gray',
};
