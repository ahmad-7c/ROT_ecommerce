/** Public pages: landing story, privacy policy and contact links, at phone size. */
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('visitors can read how it works, the policy, and reach support', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Every order is recorded/ })).toBeVisible();
  // The calculator answers with the visitor's own numbers.
  await expect(page.getByTestId('month-loss')).toHaveText('Rs 32,000');
  await page.getByLabel('How many come back out of 100').fill('10');
  await expect(page.getByTestId('month-loss')).toHaveText('Rs 16,000');
  await page.getByRole('link', { name: 'Read the privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Our guarantee' })).toBeVisible();
  await page.getByRole('link', { name: 'Report an issue' }).click();
  await expect(page).toHaveURL(/\/contact#issue$/);
  await expect(page.getByRole('link', { name: 'Report by email' })).toHaveAttribute('href', /^mailto:[^?]+\?subject=.+&body=/);
  await expect(page.getByRole('link', { name: 'Request by email' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'WhatsApp' }).first()).toHaveAttribute('href', /^https:\/\/wa\.me\/92\d{10}\?text=/);
  await expect(page.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', /^https:\/\/www\.linkedin\.com\/in\//);

  for (const path of ['/', '/privacy', '/contact']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
