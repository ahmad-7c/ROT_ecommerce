/** Login/logout, admin hidden, settings, bulk actions, link regeneration and customer cancel. */
import { expect, test } from '@playwright/test';

test('account, settings, bulk actions, regenerated link, customer cancel', async ({ page, context, browser }) => {
  const email = `e2e-flows-${Date.now()}@example.test`;
  const password = 'e2e-test-passphrase-123';
  page.on('dialog', (d) => void d.accept());
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // Signed-out visitors to /admin go to login.
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/signup');
  await page.getByLabel('Store name').fill('E2E Flows');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create store' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Logout removes the cookie (the proxy must not re-issue it) and locks the dashboard.
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await context.cookies()).find((c) => c.name === 'rg_session')).toBeUndefined();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);

  // Wrong password is generic, right password works.
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Invalid email or password')).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // /admin is hidden from ordinary sellers: no link, and a 404 (the admin view is covered by integration tests).
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  expect((await page.goto('/admin'))?.status()).toBe(404);
  await page.goto('/dashboard');

  // Settings persist.
  await page.goto('/dashboard/settings');
  await page.getByLabel(/Store name/).fill('Renamed Store');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Store name/)).toHaveValue('Renamed Store');

  await page.goto('/dashboard/import');
  await page.getByLabel('CSV file').setInputFiles('samples/generic_orders.csv');
  await page.getByRole('button', { name: 'Import orders' }).click();
  await expect(page.getByTestId('import-summary')).toContainText('26');

  // Regenerating revokes the first link; the second lets the customer cancel.
  await page.getByRole('link', { name: 'View imported orders' }).click();
  await page.getByRole('link', { name: '#1001', exact: true }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByTestId('link-status')).toHaveText('Link copied.');
  const first = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole('button', { name: 'Regenerate link' }).click();
  await expect
    .poll(async () => {
      await page.getByRole('button', { name: 'Copy link' }).click();
      await page.waitForTimeout(500);
      return page.evaluate(() => navigator.clipboard.readText());
    })
    .not.toBe(first);
  const second = await page.evaluate(() => navigator.clipboard.readText());
  const orderUrl = page.url();

  const customer = await browser.newContext({ viewport: { width: 360, height: 760 } });
  const c = await customer.newPage();
  await c.goto(first);
  await expect(c.getByText('This link is invalid or has expired')).toBeVisible();
  await c.goto(second);
  await expect(c.getByText('Renamed Store').first()).toBeVisible();
  await c.getByText('Cancel order / Order cancel karein').click();
  await c.getByLabel(/Ordered by mistake/).check();
  await c.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await expect(c.getByTestId('result-cancelled')).toBeVisible();
  await customer.close();
  await page.goto(orderUrl);
  await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();

  // Bulk: ship two orders from the list.
  await page.goto('/dashboard');
  await page.getByLabel('Select order #1002').check();
  await page.getByLabel('Select order #1003').check();
  await page.getByRole('button', { name: 'Mark shipped' }).click();
  await expect(page).toHaveURL(/notice=shipped&n=2/);
});
