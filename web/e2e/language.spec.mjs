import { expect, test, waitForAngular } from './visit.mjs';

test('a device in English opens in English, and the privacy page of before is found', async ({ page }) => {
  await page.goto('/#privacy');
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test.describe('with a device in Spanish', () => {
  test.use({ locale: 'es-CO' });

  test('opens in Spanish, and stays in English once it is chosen', async ({ page, context }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/es\/$/);
    await expect(page.getByRole('link', { name: /Descargar mi CV/ })).toBeVisible();
    await waitForAngular(page);
    await page.locator('#other-language').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const again = await context.newPage();
    await again.goto('/');
    await expect(again.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('the button leads to the same page', async ({ page }) => {
    await page.goto('/es/privacy/');
    await waitForAngular(page);
    await page.locator('#other-language').click();
    await expect(page).toHaveURL(/[^s]\/privacy\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  });

  test('an old address in English stays in English', async ({ page }) => {
    await page.goto('/en/about/');
    await page.waitForURL((address) => address.pathname === '/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
