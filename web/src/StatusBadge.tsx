/**
 * A patient's status as a badge, in the table and the drawer. The light variant's own text
 * color fails WCAG AA contrast on its tint, so the label is dark text on the status color.
 */
import { Badge } from '@mantine/core';
import type { PatientStatus } from '@fakey/shared';
import { STATUS_COLORS, STATUS_LABELS } from './status';

export function StatusBadge({ status }: { status: PatientStatus }) {
  return (
    <Badge color={STATUS_COLORS[status]} variant="light" c="dark.7">
      {STATUS_LABELS[status]}
    </Badge>
  );
}
