import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MouseEvent } from 'react';
import type { DonutChartProps } from '@mantine/charts';
import type { PieSectorDataItem } from 'recharts';
import { mockFetch, renderWithProviders } from '../../test/render';
import { Overview } from './Overview';

// Recharts draws nothing in jsdom (no layout), so the donut is replaced by a stand-in that
// renders its data and calls the same slice click handler the real chart would.
vi.mock('@mantine/charts', () => ({
  DonutChart: ({ data, pieProps }: DonutChartProps) => (
    <div data-testid="donut">
      {data.map((cell, index) => (
        <button
          key={cell.name}
          data-color={cell.color}
          onClick={(event) =>
            pieProps?.onClick?.(
              cell as unknown as PieSectorDataItem,
              index,
              event as unknown as MouseEvent<SVGGraphicsElement>,
            )
          }
        >
          {`${cell.name}=${cell.value}`}
        </button>
      ))}
    </div>
  ),
}));

const STATS = {
  total: 980,
  byStatus: { INQUIRY: 145, ONBOARDING: 195, ACTIVE: 492, CHURNED: 148 },
};

describe('Overview', () => {
  it('shows the patient count', async () => {
    mockFetch(() => ({ body: STATS }));
    renderWithProviders(<Overview />);
    expect(await screen.findByTestId('patient-count')).toHaveProperty('textContent', '980');
  });

  it('gives the donut one slice per status, with the status colors', async () => {
    mockFetch(() => ({ body: STATS }));
    renderWithProviders(<Overview />);
    const donut = await screen.findByTestId('donut');
    const slices = within(donut).getAllByRole('button');
    expect(slices.map((s) => s.textContent)).toEqual([
      'Inquiry=145',
      'Onboarding=195',
      'Active=492',
      'Churned=148',
    ]);
    expect(slices.map((s) => s.dataset.color)).toEqual([
      '#F2D65C',
      '#B4A8F5',
      '#4F9AA2',
      '#9E99AA',
    ]);
  });

  it('filters the table by status when a slice is clicked, back to page 1', async () => {
    window.history.replaceState(null, '', '/?search=smi&page=4');
    mockFetch(() => ({ body: STATS }));
    renderWithProviders(<Overview />);
    await userEvent.click(await screen.findByRole('button', { name: 'Active=492' }));
    expect(window.location.search).toBe('?search=smi&status=ACTIVE');
  });
});
