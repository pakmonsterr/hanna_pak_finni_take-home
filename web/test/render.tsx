import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { createQueryClient, Providers } from '../src/providers';

/** Renders inside the app's providers, with a fresh query client and no retries. */
export function renderWithProviders(ui: ReactElement) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  return render(<Providers client={client}>{ui}</Providers>);
}

/** Stubs `fetch` with a handler that receives the request path and query string. */
export function mockFetch(handler: (url: URL) => { status?: number; body: unknown }) {
  const calls: URL[] = [];
  const fetchMock = (input: string) => {
    const url = new URL(input, 'http://localhost');
    calls.push(url);
    const { status = 200, body } = handler(url);
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  };
  window.fetch = fetchMock as unknown as typeof fetch;
  return calls;
}
