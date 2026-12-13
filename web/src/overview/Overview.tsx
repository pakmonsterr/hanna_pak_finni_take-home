/**
 * Overview section (spec: Page layout): the Patient Count and the status donut. Always shows
 * all non-deleted patients; table search and filters don't change it.
 */
import { Box, Card, Group, SimpleGrid, Skeleton, Stack, Text, UnstyledButton } from '@mantine/core';
import { DonutChart } from '@mantine/charts';
import { PATIENT_STATUSES, type PatientStatus } from '@fakey/shared';
import { usePatientStats } from '../api/queries';
import { useErrorToast } from '../utils/use-error-toast';
import { useListQuery } from '../state/url-state';
import { STATUS_COLORS, STATUS_LABELS } from '../status';
import { TABULAR_NUMS } from '../theme';

export function Overview() {
  const stats = usePatientStats();
  const [, setQuery] = useListQuery();
  useErrorToast('stats-error', stats.isError, "Couldn't load the overview", () => {
    void stats.refetch();
  });

  const filterByStatus = (status: PatientStatus) => setQuery({ status });
  const data = PATIENT_STATUSES.map((status) => ({
    name: STATUS_LABELS[status],
    value: stats.data?.byStatus[status] ?? 0,
    color: STATUS_COLORS[status].slice,
  }));

  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }}>
      <Card withBorder padding="lg">
        <Text c="dimmed" size="sm" fw={500}>
          Patient Count
        </Text>
        {stats.data ? (
          <Text
            ff="heading"
            fz={40}
            fw={600}
            lh={1.2}
            style={{ fontVariantNumeric: TABULAR_NUMS }}
            data-testid="patient-count"
          >
            {stats.data.total.toLocaleString('en-US')}
          </Text>
        ) : (
          <Skeleton height={48} width={120} mt="xs" />
        )}
      </Card>
      <Card withBorder padding="lg">
        <Text c="dimmed" size="sm" fw={500}>
          Breakdown
        </Text>
        {stats.data ? (
          <Group gap="xl" mt="xs" wrap="nowrap">
            <DonutChart
              data={data}
              size={140}
              thickness={24}
              tooltipDataSource="segment"
              pieProps={{
                cursor: 'pointer',
                onClick: (_sector, index) => {
                  const status = PATIENT_STATUSES[index];
                  if (status) filterByStatus(status);
                },
              }}
            />
            {/* Legend doubles as a keyboard-accessible way to filter by status. */}
            <Stack gap={4}>
              {PATIENT_STATUSES.map((status) => (
                <UnstyledButton key={status} onClick={() => filterByStatus(status)}>
                  <Group gap="xs">
                    {/* A shape, not a text glyph: the pale slice colors aren't for text. */}
                    <Box
                      aria-hidden
                      w={10}
                      h={10}
                      bg={STATUS_COLORS[status].slice}
                      style={{ borderRadius: '50%' }}
                    />
                    <Text size="sm" style={{ fontVariantNumeric: TABULAR_NUMS }}>
                      {STATUS_LABELS[status]}: {stats.data.byStatus[status].toLocaleString('en-US')}
                    </Text>
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>
          </Group>
        ) : (
          <Group gap="xl" mt="xs">
            <Skeleton circle height={140} />
            <Skeleton height={80} width={140} />
          </Group>
        )}
      </Card>
    </SimpleGrid>
  );
}
