/** Shows a toast with a Retry button while a query is failing (spec: Loading, empty and error states). */
import { useEffect } from 'react';
import { Button, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

export function useErrorToast(id: string, isError: boolean, message: string, retry: () => void) {
  useEffect(() => {
    if (!isError) {
      notifications.hide(id);
      return;
    }
    notifications.show({
      id,
      color: 'red',
      autoClose: false,
      message: (
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm">{message}</Text>
          <Button
            size="compact-sm"
            variant="light"
            onClick={() => {
              notifications.hide(id);
              retry();
            }}
          >
            Retry
          </Button>
        </Group>
      ),
    });
  }, [id, isError, message, retry]);
}
