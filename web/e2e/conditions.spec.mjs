import { expect, test as plain } from '@playwright/test';
import { test, waitForAngular, waitForScene } from './visit.mjs';

const PAGES = ['/', '/es/', '/privacy/', '/es/privacy/'];
const SIZES = [
  [320, 568],
  [375, 667],
  [820, 1180],
  [1180, 820],
  [1440, 736],
  [1920, 960],
];

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves by itself, from the start', async ({ page }) => {
    await page.goto('/');
    await waitForScene(page);
    // What fades once when the scene arrives is a transition, and it stays: it is what moves by itself that may not be there.
    const running = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => animation instanceof window.CSSAnimation && animation.playState === 'running').length,
    );
    expect(running).toBe(0);
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('everything is read and the CV is there', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Jochi Duarte' })).toBeVisible();
    await page.locator('.chapters label', { hasText: 'Django' }).click();
    await expect(page.locator('.caption', { hasText: 'my dog' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Download my CV/ })).toBeVisible();
    await expect(page.locator('.pause')).toBeHidden();
  });
});

plain('without the scene, who he is, his CV and his links stay', async ({ page }) => {
  await page.route('**/scene/**', (route) => route.abort());
  await page.goto('/');
  await waitForScene(page);
  await expect(page.locator('html')).toHaveClass(/no-scene/);
  await expect(page.getByRole('heading', { level: 1, name: 'Jochi Duarte' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Download my CV/ })).toBeVisible();
});

for (const [address, name, link] of [
  ['/', 'Jochi Duarte', /Download my CV/],
  ['/privacy/', 'Privacy', /@/],
]) {
  plain(`${address} stays when its own code is cut half way`, async ({ page, request }) => {
    const written = await (await request.get(address)).text();
    const [, code] = written.match(/<link rel="modulepreload" href="([^"]+)"/);
    await page.route(`**/${code}`, (route) => route.abort());
    const told = page.waitForEvent('console', (message) => message.type() === 'error' && /ERROR/.test(message.text()));
    await page.goto(address);
    await told;
    // Angular has started, and what it erases goes a moment after the error.
    await expect(page.locator('app-root[ngh]')).toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByRole('link', { name: link }).first()).toBeVisible();
  });
}

for (const [width, height] of SIZES) {
  test(`nothing goes out to the sides at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const address of PAGES) {
      await page.goto(address);
      await waitForAngular(page);
      const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wider, address).toBeLessThanOrEqual(0);
    }
  });
}
