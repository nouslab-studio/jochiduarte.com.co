import { expect, test as plain } from '@playwright/test';
import { listMovedAddresses } from '../scripts/moved.mjs';
import { test, waitForAngular } from './visit.mjs';

const isAt = (path) => (address) => address.pathname === path;

test('every old address leads to its page, in its language', async ({ page }) => {
  test.setTimeout(120_000);
  for (const { from, to } of await listMovedAddresses()) {
    await page.goto(from);
    await page.waitForURL(isAt(to));
    await waitForAngular(page);
  }
});

// The answer of an address that is not there is an error by itself, so these do not count what fails behind.
for (const [from, to] of [
  ['/an-address/that-never-was/', '/'],
  ['/es/una-que-no-existe', '/es/'],
]) {
  plain(`${from}, which is not there, leads to ${to}`, async ({ page }) => {
    await page.goto(from);
    await page.waitForURL(isAt(to));
    await expect(page.getByRole('heading', { level: 1, name: 'Jochi Duarte' })).toBeVisible();
  });
}

plain.describe('without scripts', () => {
  plain.use({ javaScriptEnabled: false });

  plain('an old address still leads to its page', async ({ page }) => {
    await page.goto('/privacidad/');
    await page.waitForURL(isAt('/es/privacy/'));
  });
});
