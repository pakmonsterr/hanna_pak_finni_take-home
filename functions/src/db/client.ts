/**
 * The Data Connect client. The API runs only the predefined operations in
 * `dataconnect/connector/` (connector `api`), by name, with variables: user
 * input is never built into a query string.
 *
 * Locally, the Admin SDK talks to the emulator when `DATA_CONNECT_EMULATOR_HOST`
 * is set (the Functions emulator and `firebase emulators:exec` set it).
 */
import { getApps, initializeApp } from 'firebase-admin/app';
import { getDataConnect, type DataConnect } from 'firebase-admin/data-connect';

/** Must match `dataconnect/dataconnect.yaml` and `dataconnect/connector/connector.yaml`. */
export const CONNECTOR_CONFIG = {
  serviceId: 'fakey',
  location: 'us-central1',
  connector: 'api',
} as const;

let instance: DataConnect | undefined;

export function dataConnect(): DataConnect {
  if (instance === undefined) {
    const app = getApps()[0] ?? initializeApp();
    instance = getDataConnect({ ...CONNECTOR_CONFIG }, app);
  }
  return instance;
}

/** Runs a predefined query by name. */
export async function runQuery<Data, Variables extends object>(
  name: string,
  variables: Variables,
): Promise<Data> {
  const result = await dataConnect().executeQuery<Data, Variables>(name, variables);
  return result.data;
}

/** Runs a predefined mutation by name. */
export async function runMutation<Data, Variables extends object>(
  name: string,
  variables: Variables,
): Promise<Data> {
  const result = await dataConnect().executeMutation<Data, Variables>(name, variables);
  return result.data;
}
