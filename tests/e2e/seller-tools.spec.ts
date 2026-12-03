/** Onboarding, add order by hand, send queue, fix phone, insights. Phone-sized: many sellers work there. */
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('a new seller adds, sends and fixes orders on a phone', async ({ page, context }) => {
  // Never leave the test machine: answer wa.me locally.
  await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ body: 'wa' }));
  page.on('dialog', (d) => void d.accept());

  await page.goto('/signup');
  await page.getByLabel('Store name').fill('E2E Tools');
  await page.getByLabel('Email').fill(`e2e-tools-${Date.now()}@example.test`);
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create store' }).click();
  await expect(page.getByText('Password must be at least 10 characters')).toBeVisible();
  await expect(page.getByLabel('Store name')).toHaveValue('E2E Tools'); // kept after an error
  await page.getByLabel('Password').fill('e2e-test-passphrase-123');
  await page.getByRole('button', { name: 'Create store' }).click();
  await expect(page.getByText('0 of 4 done')).toBeVisible();

  // Add by hand: errors keep the typed values.
  await page.getByRole('link', { name: 'Add one by hand' }).click();
  await page.getByLabel('Customer name').fill('Sana Malik');
  await page.getByLabel('WhatsApp number').fill('12345');
  await page.getByLabel('Cash to collect (Rs)').fill('3,200');
  await page.getByLabel('Full address').fill('House 9, Street 2, Johar Town');
  await page.getByLabel('City').fill('Lahore');
  await page.getByRole('button', { name: 'Save order' }).click();
  await expect(page.getByText('Enter a Pakistani mobile number')).toBeVisible();
  await expect(page.getByLabel('Customer name')).toHaveValue('Sana Malik');
  await page.getByLabel('WhatsApp number').fill('0301 2345678');
  await page.getByRole('button', { name: 'Save order' }).click();
  await expect(page.getByText('Order added and scored.')).toBeVisible();

  // Import a file that contains an invalid phone.
  await page.goto('/dashboard/import');
  await expect(page.getByRole('heading', { name: 'Where do your orders come in?' })).toBeVisible();
  await page.getByText('Excel or Google Sheets').click();
  await expect(page.getByText('Excel files ending in .xlsx will not work.')).toBeVisible();
  await page.getByLabel('CSV file').setInputFiles({
    name: 'two.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'order_id,customer_name,phone,address,city,cod_amount\n#A1,Bilal Shah,03007654321,"House 1, Street 1, DHA",Karachi,1500\n#A2,Hira Noor,n/a,"House 2, Street 1, DHA",Karachi,1500\n',
    ),
  });
  await page.getByRole('button', { name: 'Import orders' }).click();
  await page.getByRole('link', { name: 'View imported orders' }).click();
  await page.getByRole('link', { name: '#A2', exact: true }).click();
  await page.getByLabel(/can't receive WhatsApp/).fill('0333 1112223');
  await page.getByRole('button', { name: 'Save number' }).click();
  await expect(page.getByText('Phone fixed.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send on WhatsApp' })).toBeVisible();

  // Queue: send one, mark one confirmed, skip one.
  await page.getByRole('link', { name: 'Send queue' }).click();
  await expect(page.getByText('1 of 3')).toBeVisible();
  const popup = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click();
  await (await popup).waitForURL(/wa\.me\/92\d{10}\?text=/);
  await expect(page.getByText('2 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Mark confirmed' }).click();
  await expect(page.getByText('3 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('2 handled, 1 skipped.')).toBeVisible();

  // Too early to remind anyone.
  await page.getByRole('link', { name: /Follow up/ }).click();
  await expect(page.getByText('No one to remind')).toBeVisible();

  await page.getByRole('link', { name: 'Orders', exact: true }).click();
  await expect(page.getByText('2 of 4 done')).toBeVisible();
  await page.getByRole('link', { name: 'Insights' }).click();
  await expect(page.getByRole('heading', { name: 'Does confirming help?' })).toBeVisible();

  // No sideways scrolling on a phone.
  for (const path of ['/dashboard', '/dashboard/queue', '/dashboard/insights', '/dashboard/settings', '/dashboard/import', '/dashboard/orders/new']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
