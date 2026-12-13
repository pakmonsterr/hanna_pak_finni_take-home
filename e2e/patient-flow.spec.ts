/**
 * Happy path through the whole stack (spec: Testing): add a patient, find them by search,
 * change their status, and delete them. One axe scan runs with the drawer open.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Letters only, so it passes the name rules, and unique per run. */
const uniqueLastName = () =>
  'Playwright' +
  Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(
    '',
  );

/** Picks a Select option; the options list is rendered outside the drawer. */
async function pick(page: Page, drawer: Locator, label: string, option: string) {
  await drawer.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('add, find, edit and delete a patient', async ({ page }) => {
  const lastName = uniqueLastName();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Fakey' })).toBeVisible();

  // Add
  await page.getByRole('button', { name: 'Add patient' }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByLabel('First name').fill('Testy');
  await drawer.getByLabel('Last name').fill(lastName);
  await drawer.getByLabel('Date of birth').fill('14-Mar-1988');
  await drawer.getByLabel('Date of birth').press('Tab');
  await pick(page, drawer, 'Status', 'Inquiry');
  await drawer.getByLabel('Street 1').fill('1 Test Way');
  await drawer.getByLabel('City').fill('Arlington');
  await drawer.getByRole('combobox', { name: 'State' }).fill('VA');
  await drawer.getByRole('combobox', { name: 'State' }).press('Enter');
  await drawer.getByLabel('ZIP').fill('22202');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Patient saved')).toBeVisible();
  await expect(drawer.getByText('Added as Inquiry')).toBeVisible();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();

  // Find by search
  await page.getByRole('textbox', { name: 'Search' }).fill(lastName);
  const row = page.getByRole('row').filter({ hasText: lastName });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(drawer.getByRole('heading', { name: `Testy ${lastName}` })).toBeVisible();
  await expect(drawer.getByText('14-Mar-1988')).toBeVisible();

  // Accessibility: the main page with the drawer open, once its history has loaded and the
  // open animation and earlier toasts have finished (mid-fade colors fail contrast checks).
  await expect(drawer.getByText('Added as Inquiry')).toBeVisible();
  await expect(page.getByText('Patient saved')).toBeHidden({ timeout: 10_000 });
  await page.waitForTimeout(500);
  const scan = await new AxeBuilder({ page }).analyze();
  const violations = scan.violations.map((v) => ({
    rule: `${v.id}: ${v.help}`,
    nodes: v.nodes.map((n) => `${n.target.join(' ')} ${n.failureSummary ?? ''}`.slice(0, 300)),
  }));
  expect(violations).toEqual([]);

  // Edit the status
  await drawer.getByRole('button', { name: 'Edit' }).click();
  await pick(page, drawer, 'Status', 'Active');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(drawer.getByText('Inquiry → Active')).toBeVisible();
  await expect(row.getByText('Active', { exact: true })).toBeVisible();

  // Delete
  await drawer.getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: `Delete Testy ${lastName}?` })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('Patient deleted')).toBeVisible();
  await expect(page.getByText('No patients match')).toBeVisible();
});
