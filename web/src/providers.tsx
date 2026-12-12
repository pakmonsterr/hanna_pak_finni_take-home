import type { ReactNode } from 'react';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Failures surface as a toast with Retry, so one automatic retry is enough.
      queries: { retry: 1, refetchOnWindowFocus: false },
    },
  });
}

/** Mantine (default theme until theming), toasts and TanStack Query. */
export function Providers({ children, client }: { children: ReactNode; client: QueryClient }) {
  return (
    <MantineProvider>
      <Notifications />
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MantineProvider>
  );
}
