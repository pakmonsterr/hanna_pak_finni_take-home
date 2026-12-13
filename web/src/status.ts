/** Status labels and colors, shared by the donut and the badges (rules: design-standards.md). */
import type { PatientStatus } from '@fakey/shared';

export const STATUS_LABELS: Record<PatientStatus, string> = {
  INQUIRY: 'Inquiry',
  ONBOARDING: 'Onboarding',
  ACTIVE: 'Active',
  CHURNED: 'Churned',
};

interface StatusColors {
  /** Badge background. */
  fill: string;
  /** Badge label, dark in the same hue (at least 6:1 on the fill). */
  text: string;
  /** Donut slice and legend dot: a deeper shade, since the fills are too pale for a chart. */
  slice: string;
}

/** Soft colors that follow the lifecycle: new, in progress, healthy, faded out. */
export const STATUS_COLORS: Record<PatientStatus, StatusColors> = {
  INQUIRY: { fill: '#FFEB8F', text: '#5C4A00', slice: '#F2D65C' },
  ONBOARDING: { fill: '#CFC5FF', text: '#2B2170', slice: '#B4A8F5' },
  ACTIVE: { fill: '#A8D3D6', text: '#174A4F', slice: '#4F9AA2' },
  CHURNED: { fill: '#D8D5DF', text: '#3D3A48', slice: '#9E99AA' },
};
