import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, api, listQueryString } from './client';
import { DEFAULT_LIST_QUERY } from '../state/url-state';

const respond = (status: number, body: string, type = 'application/json') =>
  vi.fn().mockResolvedValue(new Response(body, { status, headers: { 'Content-Type': type } }));

afterEach(() => vi.unstubAllGlobals());

describe('api client', () => {
  it('returns the parsed body on success', async () => {
    const stats = { total: 3, byStatus: { INQUIRY: 1, ONBOARDING: 0, ACTIVE: 2, CHURNED: 0 } };
    const fetchMock = respond(200, JSON.stringify(stats));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api.getStats()).resolves.toEqual(stats);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/patients/stats');
  });

  it('parses the API error shape into a typed error', async () => {
    const error = {
      code: 'VALIDATION_ERROR',
      message: 'Invalid query',
      fields: { pageSize: 'Must be one of 25, 50, 100' },
    };
    vi.stubGlobal('fetch', respond(400, JSON.stringify({ error })));
    const result = await api.getStats().catch((e: unknown) => e);
    expect(result).toBeInstanceOf(ApiRequestError);
    expect(result).toMatchObject({ status: 400, body: error, message: 'Invalid query' });
  });

  it('handles errors that are not in the API shape', async () => {
    vi.stubGlobal('fetch', respond(400, '<html>Bad Request</html>', 'text/html'));
    await expect(api.getStats()).rejects.toMatchObject({ status: 400, body: null });
    vi.stubGlobal('fetch', respond(500, JSON.stringify({ error: { code: 'NOPE', message: 'x' } })));
    await expect(api.getStats()).rejects.toMatchObject({ status: 500, body: null });
  });

  it('reports network failures as status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api.getStats()).rejects.toMatchObject({ status: 0, body: null });
  });

  it('builds the list query string, leaving defaults out', () => {
    expect(listQueryString(DEFAULT_LIST_QUERY)).toBe('');
    expect(
      listQueryString({
        search: 'a&b',
        searchMode: 'address',
        status: 'ACTIVE',
        sort: 'lastName',
        order: 'desc',
        page: 2,
        pageSize: 50,
      }),
    ).toBe(
      '?search=a%26b&searchMode=address&status=ACTIVE&sort=lastName&order=desc&page=2&pageSize=50',
    );
  });
});
