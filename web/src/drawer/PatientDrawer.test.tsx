import { useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Patient } from '@fakey/shared';
import { renderWithProviders } from '../../test/render';
import { PatientDrawer, type DrawerTarget } from './PatientDrawer';

const PATIENT: Patient = {
  id: '00000000-0000-4000-8000-000000000001',
  firstName: 'Ada',
  middleName: null,
  lastName: 'Lovelace',
  dateOfBirth: '1988-03-14',
  status: 'ACTIVE',
  street1: '1 Main St',
  street2: null,
  city: 'Springfield',
  state: 'IL',
  zip: '01234',
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt: '2026-12-01T12:00:00.000Z',
  version: 3,
};

interface Call {
  method: string;
  url: URL;
  body: unknown;
}
type Reply = { status?: number; body?: unknown; pending?: boolean };

/** Stubs `fetch`, recording each call's method, URL and JSON body. */
function mockApi(handler: (call: Call) => Reply) {
  const calls: Call[] = [];
  window.fetch = ((input: string, init?: RequestInit) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: new URL(input, 'http://localhost'),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const { status = 200, body, pending } = handler(call);
    if (pending) return new Promise(() => {});
    return Promise.resolve(
      status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
          }),
    );
  }) as unknown as typeof fetch;
  return calls;
}

/** Answers the drawer's reads for `PATIENT`; `write` handles POST / PATCH / DELETE. */
function api(write: (call: Call) => Reply = () => ({ status: 500, body: {} }), patient = PATIENT) {
  return mockApi((call) => {
    if (call.method !== 'GET') return write(call);
    if (call.url.pathname.endsWith('/history')) {
      return {
        body: {
          data: [
            {
              changedAt: patient.updatedAt,
              status: { from: 'INQUIRY', to: 'ACTIVE' },
              changes: [
                { field: 'middleName', from: null, to: 'Ann' },
                { field: 'dateOfBirth', from: '1988-03-15', to: '1988-03-14' },
              ],
            },
            { changedAt: patient.createdAt, status: { from: null, to: 'INQUIRY' }, changes: [] },
          ],
        },
      };
    }
    return { body: patient };
  });
}

let lastTarget: DrawerTarget = null;
function Harness({ initial }: { initial: DrawerTarget }) {
  const [target, setTarget] = useState<DrawerTarget>(initial);
  const change = (next: DrawerTarget) => {
    lastTarget = next;
    setTarget(next);
  };
  return <PatientDrawer target={target} onTargetChange={change} />;
}
function renderDrawer(initial: DrawerTarget) {
  lastTarget = initial;
  return renderWithProviders(<Harness initial={initial} />);
}
const openPatient = { kind: 'patient', id: PATIENT.id } as const;

const user = () => userEvent.setup();

async function fillNewPatient(u: ReturnType<typeof user>) {
  await u.type(screen.getByLabelText(/First name/), 'Grace');
  await u.type(screen.getByLabelText(/Last name/), 'Hopper');
  await u.type(screen.getByLabelText(/Date of birth/), '09-Dec-1906');
  await u.click(screen.getByRole('combobox', { name: /Status/ }));
  await u.click(await screen.findByText('Inquiry', { selector: '[role=option], [role=option] *' }));
  await u.type(screen.getByLabelText(/Street 1/), '2 Navy Way');
  await u.type(screen.getByLabelText(/City/), 'Arlington');
  await u.type(screen.getByRole('combobox', { name: /State/ }), 'VA');
  await u.keyboard('{Enter}');
  await u.type(screen.getByLabelText(/ZIP/), '22202');
}

describe('PatientDrawer: view', () => {
  it('shows the details and the history, one entry per save, newest first', async () => {
    api();
    renderDrawer(openPatient);
    expect(await screen.findByText('Middle name: — → Ann')).toBeTruthy();
    expect(screen.getByText('Date of birth: 15-Mar-1988 → 14-Mar-1988')).toBeTruthy();
    const items = await screen.findAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Inquiry → Active'),
      expect.stringContaining('Added as Inquiry'),
    ]);
  });
});

describe('PatientDrawer: create', () => {
  it('shows inline errors from the shared schema on submit', async () => {
    const calls = api();
    renderDrawer({ kind: 'new' });
    const u = user();
    await u.type(screen.getByLabelText(/ZIP/), '123');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getAllByText('Required').length).toBeGreaterThan(0);
    expect(screen.getByText('Must be 5 digits')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('accepts a typed DD-MMM-YYYY date and creates the patient', async () => {
    const calls = api((call) => ({ status: 201, body: { ...PATIENT, ...(call.body as object) } }));
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    await u.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      firstName: 'Grace',
      dateOfBirth: '1906-12-09',
      status: 'INQUIRY',
      state: 'VA',
      zip: '22202',
    });
    expect(await screen.findByText('Patient saved')).toBeTruthy();
    await waitFor(() => expect(lastTarget).toEqual({ kind: 'patient', id: PATIENT.id }));
  });

  it('ignores a typed date of birth in the future', async () => {
    api();
    renderDrawer({ kind: 'new' });
    const u = user();
    await u.type(screen.getByLabelText(/Date of birth/), '01-Jan-2999');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    const input = screen.getByLabelText(/Date of birth/);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('shows API field errors on the matching inputs', async () => {
    api(() => ({
      status: 400,
      body: {
        error: { code: 'VALIDATION_ERROR', message: 'Invalid', fields: { city: 'Bad city' } },
      },
    }));
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Bad city')).toBeTruthy();
  });

  it('warns about a possible duplicate and resends with confirmDuplicate on Save anyway', async () => {
    const calls = api((call) =>
      call.url.search === '?confirmDuplicate=true'
        ? { status: 201, body: PATIENT }
        : {
            status: 409,
            body: { error: { code: 'POSSIBLE_DUPLICATE', message: 'x', matches: [PATIENT] } },
          },
    );
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists at a different address/)).toBeTruthy();
    expect(screen.getByText(/Ada Lovelace, born 14-Mar-1988/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Save anyway' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'POST').map((c) => c.url.search)).toEqual([
        '',
        '?confirmDuplicate=true',
      ]),
    );
  });

  it('Cancel on the duplicate warning saves nothing', async () => {
    const calls = api(() => ({
      status: 409,
      body: { error: { code: 'POSSIBLE_DUPLICATE', message: 'x', matches: [PATIENT] } },
    }));
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    await u.click(screen.getByRole('button', { name: 'Save' }));
    const alert = (await screen.findByText('Possible duplicate')).closest('[role="alert"]');
    await u.click(within(alert as HTMLElement).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Possible duplicate')).toBeNull();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1);
  });

  it('refuses an exact duplicate', async () => {
    api(() => ({
      status: 409,
      body: { error: { code: 'DUPLICATE_PATIENT', message: 'x', matches: [PATIENT] } },
    }));
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This patient already exists')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save anyway' })).toBeNull();
  });

  it('disables Save while the save is in progress', async () => {
    api(() => ({ pending: true }));
    renderDrawer({ kind: 'new' });
    const u = user();
    await fillNewPatient(u);
    const save = screen.getByRole('button', { name: 'Save' });
    await u.click(save);
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(true));
    expect(save.getAttribute('data-loading')).toBe('true');
  });
});

describe('PatientDrawer: edit', () => {
  it('sends only the changed fields plus version', async () => {
    const calls = api((call) => ({ body: { ...PATIENT, ...(call.body as object), version: 4 } }));
    renderDrawer(openPatient);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Edit' }));
    const city = screen.getByLabelText(/City/);
    await u.clear(city);
    await u.type(city, 'Shelbyville');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      city: 'Shelbyville',
      version: 3,
    });
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy();
  });

  it('on an edit conflict, shows the message and Reload loads the latest version', async () => {
    let latest = PATIENT;
    const calls = mockApi((call) => {
      if (call.method === 'PATCH') {
        latest = { ...PATIENT, city: 'Capital City', version: 4 };
        return { status: 409, body: { error: { code: 'EDIT_CONFLICT', message: 'x' } } };
      }
      if (call.url.pathname.endsWith('/history')) return { body: { data: [] } };
      return { body: latest };
    });
    renderDrawer(openPatient);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Edit' }));
    await u.type(screen.getByLabelText(/Street 2/), 'Apt 9');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This patient was changed by someone else')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Reload' }));
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>(/City/).value).toBe('Capital City'),
    );
    expect(screen.getByLabelText<HTMLInputElement>(/Street 2/).value).toBe('');
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(1);
  });

  it('asks before discarding unsaved changes', async () => {
    api();
    renderDrawer(openPatient);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Edit' }));
    await u.type(screen.getByLabelText(/Street 2/), 'Apt 9');
    await u.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Discard unsaved changes?')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText<HTMLInputElement>(/Street 2/).value).toBe('Apt 9');
    await u.click(screen.getByRole('button', { name: 'Cancel' }));
    await u.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy();
  });
});

describe('PatientDrawer: delete', () => {
  it('confirms, soft deletes, toasts and closes', async () => {
    const calls = api(() => ({ status: 204 }));
    renderDrawer(openPatient);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Ada Lovelace?' });
    await u.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Patient deleted')).toBeTruthy();
    expect(calls.find((c) => c.method === 'DELETE')?.url.pathname).toBe(
      `/api/v1/patients/${PATIENT.id}`,
    );
    await waitFor(() => expect(lastTarget).toBeNull());
  });
});
