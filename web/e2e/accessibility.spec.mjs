import AxeBuilder from '@axe-core/playwright';
import { expect, test, waitForScene } from './visit.mjs';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const listProblems = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`);
};

for (const address of ['/', '/es/', '/privacy/', '/es/privacy/']) {
  test(`axe finds nothing in ${address}`, async ({ page }) => {
    // The light goes up when it opens: it is read when it has arrived, as whoever stays sees it.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(address);
    await waitForScene(page);
    expect(await listProblems(page)).toEqual([]);
  });
}

test('axe finds nothing in what each part of the workshop tells', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await waitForScene(page);
  for (const name of ['Work', 'Django', 'Sudo', 'NousLab']) {
    await page.locator('.chapters label', { hasText: name }).click();
    expect(await listProblems(page), name).toEqual([]);
  }
});
