/** The Cloud Function export (index.ts). */
import { describe, expect, it } from 'vitest';
import { api } from '../../src/index';

describe('api function', () => {
  it('is a 2nd-gen HTTPS function in us-central1', () => {
    const endpoint = (
      api as unknown as { __endpoint: { region: string[]; platform: string; httpsTrigger: object } }
    ).__endpoint;
    expect(endpoint.platform).toBe('gcfv2');
    expect(endpoint.region).toEqual(['us-central1']);
    expect(endpoint.httpsTrigger).toBeDefined();
  });
});
