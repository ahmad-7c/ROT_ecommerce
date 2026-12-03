/**
 * SPEC §11 E2E: sign up → import samples/generic_orders.csv → open an order →
 * "Copy link" → visit link → add landmark → confirm → dashboard shows
 * "Confirmed" with the landmark → export CSV contains it.
 */
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('seller confirms an order end to end via the customer link', async ({ page, context, browser }) => {
  const email = `e2e-${Date.now()}@example.test`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // Sign up
  await page.goto('/signup');
  await page.getByLabel('Store name').fill('E2E Kapra Co');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('e2e-test-passphrase-123');
  await page.getByRole('button', { name: 'Create store' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Import the generic sample
  await page.getByRole('link', { name: 'Import', exact: true }).click();
  await page.getByLabel('CSV file').setInputFiles('samples/generic_orders.csv');
  await page.getByRole('button', { name: 'Import orders' }).click();
  await expect(page).toHaveURL(/\/dashboard\/import\/[0-9a-f-]{36}$/);
  const summary = page.getByTestId('import-summary');
  await expect(summary).toContainText('Imported');
  await expect(summary).toContainText('26');

  // Open order #1001 and copy its link
  await page.getByRole('link', { name: 'View imported orders' }).click();
  await page.getByRole('link', { name: '#1001', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Order #1001' })).toBeVisible();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByTestId('link-status')).toHaveText('Link copied.');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/c\/[A-Za-z0-9_-]{64}$/);
  const orderUrl = page.url();

  // Customer: separate browser context (no seller cookie), phone-sized
  const customer = await browser.newContext({ viewport: { width: 360, height: 760 } });
  const cpage = await customer.newPage();
  await cpage.goto(link);
  await expect(cpage.getByRole('heading', { name: 'Order #1001' })).toBeVisible();
  await expect(cpage.getByText('Rs 2,499')).toBeVisible();
  await expect(cpage.getByText('•••• 4567')).toBeVisible();
  await cpage.getByLabel(/landmark/i).fill('Near the green gate');
  await cpage.getByRole('button', { name: /Confirm order/ }).click();
  await expect(cpage.getByTestId('result-confirmed')).toContainText('Order confirmed');
  await customer.close();

  // Seller sees Confirmed + landmark
  await page.goto(orderUrl);
  await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible();
  await expect(page.getByTestId('customer-note')).toHaveText('Near the green gate');

  // Export contains it
  await page.goto('/dashboard');
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Export confirmed CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('order_id,customer_name,phone,address,landmark_note,city,cod_amount,items');
  expect(csv).toMatch(/#1001,Ayesha Khan,03001234567,"House 12, Street 5, Gulberg III",Near the green gate,Lahore,2499,/);
});
