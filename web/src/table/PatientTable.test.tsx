import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Patient, PatientListResponse } from '@fakey/shared';
import { mockFetch, renderWithProviders } from '../../test/render';
import { PatientTable } from './PatientTable';
import { nextSort } from './sort';

const PATIENT: Patient = {
  id: '00000000-0000-4000-8000-000000000001',
  firstName: 'Ada',
  middleName: null,
  lastName: 'Lovelace',
  dateOfBirth: '1988-03-14',
  status: 'ACTIVE',
  street1: '1 Main St',
  street2: 'Apt 4',
  city: 'Springfield',
  state: 'IL',
  zip: '01234',
  createdAt: '2026-12-12T12:00:00.000Z',
  updatedAt: '2026-12-12T12:00:00.000Z',
  version: 1,
};

const page = (data: Patient[], total = data.length): PatientListResponse => ({
  data,
  total,
  page: 1,
  pageSize: 25,
});

function renderTable() {
  const props = { onAddPatient: vi.fn(), onOpenPatient: vi.fn() };
  renderWithProviders(<PatientTable {...props} />);
  return props;
}

describe('nextSort', () => {
  it('cycles ascending → descending → off, and starts a new column ascending', () => {
    expect(nextSort({}, 'lastName')).toEqual({ column: 'lastName', order: 'asc' });
    expect(nextSort({ sort: 'lastName', order: 'asc' }, 'lastName')).toEqual({
      column: 'lastName',
      order: 'desc',
    });
    expect(nextSort({ sort: 'lastName', order: 'desc' }, 'lastName')).toBeUndefined();
    expect(nextSort({ sort: 'lastName', order: 'desc' }, 'city')).toEqual({
      column: 'city',
      order: 'asc',
    });
  });
});

describe('PatientTable', () => {
  it('renders rows from the API with formatted cells', async () => {
    mockFetch(() => ({ body: page([PATIENT]) }));
    const { onOpenPatient } = renderTable();
    expect(await screen.findByText('Lovelace')).toBeTruthy();
    expect(screen.getByText('14-Mar-1988')).toBeTruthy();
    expect(screen.getByText('1 Main St, Apt 4')).toBeTruthy();
    expect(screen.getByText('01234')).toBeTruthy();
    await userEvent.click(screen.getByText('Lovelace'));
    expect(onOpenPatient).toHaveBeenCalledWith(PATIENT.id);
  });

  it('reads its state from the URL and sends it to the API', async () => {
    window.history.replaceState(null, '', '/?search=lov&status=ACTIVE&sort=city&order=desc&page=2');
    const calls = mockFetch(() => ({ body: { ...page([PATIENT], 30), page: 2 } }));
    renderTable();
    await screen.findByText('Lovelace');
    expect(calls[0]?.search).toBe('?search=lov&status=ACTIVE&sort=city&order=desc&page=2');
    expect(screen.getByLabelText<HTMLInputElement>('Search').value).toBe('lov');
  });

  it('cycles a header through ascending, descending and off in the URL', async () => {
    mockFetch(() => ({ body: page([PATIENT]) }));
    renderTable();
    await screen.findByText('Lovelace');
    const header = () => screen.getByRole('columnheader', { name: /Last name/ });
    await userEvent.click(header());
    expect(window.location.search).toBe('?sort=lastName&order=asc');
    await userEvent.click(header());
    expect(window.location.search).toBe('?sort=lastName&order=desc');
    await userEvent.click(header());
    expect(window.location.search).toBe('');
  });

  it('writes the search to the URL after the debounce, and toggles the search mode', async () => {
    window.history.replaceState(null, '', '/?page=3');
    const calls = mockFetch(() => ({ body: page([PATIENT]) }));
    renderTable();
    await screen.findByText('Lovelace');
    await userEvent.type(screen.getByLabelText('Search'), 'main');
    await waitFor(() => expect(window.location.search).toBe('?search=main'));
    await userEvent.click(screen.getByText('Address'));
    expect(window.location.search).toBe('?search=main&searchMode=address');
    await waitFor(() => expect(calls.at(-1)?.search).toBe('?search=main&searchMode=address'));
  });

  it('shows "No patients yet" with Add patient when there are no patients', async () => {
    mockFetch(() => ({ body: page([]) }));
    const { onAddPatient } = renderTable();
    expect(await screen.findByText('No patients yet')).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Add patient' });
    await userEvent.click(buttons.at(-1)!);
    expect(onAddPatient).toHaveBeenCalled();
  });

  it('shows "No patients match" with Clear filters when filters match nothing', async () => {
    window.history.replaceState(null, '', '/?search=zzz&status=CHURNED&sort=zip&order=asc');
    mockFetch(() => ({ body: page([]) }));
    renderTable();
    expect(await screen.findByText('No patients match')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(window.location.search).toBe('?sort=zip&order=asc');
    expect(screen.getByLabelText<HTMLInputElement>('Search').value).toBe('');
  });
});
