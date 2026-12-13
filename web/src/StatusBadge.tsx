/** A patient's status as a badge, in the table and the drawer: soft fill, dark label. */
import { Badge } from '@mantine/core';
import type { PatientStatus } from '@fakey/shared';
import { STATUS_COLORS, STATUS_LABELS } from './status';

export function StatusBadge({ status }: { status: PatientStatus }) {
  const { fill, text } = STATUS_COLORS[status];
  return (
    <Badge variant="filled" bg={fill} c={text}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
