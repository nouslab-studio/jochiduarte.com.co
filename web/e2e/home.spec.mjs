import { expect, test, waitForScene } from './visit.mjs';

const SITES = [
  ['LinkedIn', 'https://www.linkedin.com/in/jose-luis-duarte-mesa'],
  ['Instagram', 'https://www.instagram.com/sudoxfounder'],
];
const CHAPTERS = [
  ['Work', 'CleverTap', null],
  ['Django', 'my dog', 'https://www.instagram.com/blue_djangology'],
  ['Sudo', 'Sudo is me', 'https://www.instagram.com/sudoxfounder'],
  ['NousLab', 'my lab', 'https://nouslab.studio'],
];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForScene(page);
});

test('says who he is, with every drawing of the scene in its place', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1, name: 'Jochi Duarte' })).toBeVisible();
  await expect(page.getByText('Software engineer in Bogotá.')).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/no-scene/);
  const empty = await page.locator('.scene img').evaluateAll((images) => images.filter((image) => !image.naturalWidth));
  expect(empty).toHaveLength(0);
});

for (const [name, words, address] of CHAPTERS) {
  test(`tells about ${name} when it is touched, and lets it go when it is touched again`, async ({ page }) => {
    const caption = page.locator('.caption', { hasText: words });
    await expect(caption).toBeHidden();
    const label = page.locator('.chapters label', { hasText: name });
    await label.click();
    await expect(caption).toBeVisible();
    if (address) {
      const link = caption.getByRole('link');
      await expect(link).toHaveAttribute('href', address);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await label.click();
    await expect(caption).toBeHidden();
  });
}

test('answers whoever touches the scene itself', async ({ page }) => {
  await page.locator('.spot-django').click();
  await expect(page.getByRole('radio', { name: 'Django' })).toBeChecked();
});

test('gives the CV with one touch, and in its two addresses', async ({ page, request, browserName }) => {
  const cv = page.getByRole('link', { name: /Download my CV/ });
  if (browserName === 'webkit') {
    await expect(cv).toHaveAttribute('download', '');
  } else {
    const download = page.waitForEvent('download');
    await cv.click();
    expect((await download).suggestedFilename()).toBe('jose-luis-duarte-cv.pdf');
  }
  const [now, before] = await Promise.all(
    ['/', '/next/'].map((home) => request.get(`${home}assets/cv/jose-luis-duarte-cv.pdf`)),
  );
  expect((await now.body()).subarray(0, 5).toString()).toBe('%PDF-');
  expect((await before.body()).equals(await now.body())).toBe(true);
});

test('leads to his other places in another tab', async ({ page }) => {
  for (const [name, address] of SITES) {
    const link = page.locator('.links').getByRole('link', { name });
    await expect(link).toHaveAttribute('href', address);
    await expect(link).toHaveAttribute('target', '_blank');
  }
});

test('the pause leaves everything still, and play lets it go on', async ({ page }) => {
  const running = () =>
    page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length);
  await page.getByRole('button', { name: 'Pause the scene' }).click();
  await expect.poll(running).toBe(0);
  await page.getByRole('button', { name: 'Play the scene' }).click();
  await expect.poll(running).toBeGreaterThan(0);
});

test('is used whole with the keyboard', async ({ page, browserName, isMobile }) => {
  // Safari only goes through the links with Option and Tab, which this browser does not have.
  test.skip(browserName === 'webkit' || isMobile, 'no Tab through links');
  await expect(page.getByRole('button', { name: 'Pause the scene' })).toBeVisible();
  const names = [];
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press('Tab');
    names.push(await page.evaluate(() => document.activeElement?.className || document.activeElement?.textContent));
  }
  expect(names.join(' ')).toMatch(/pause.*language.*Jochi Duarte.*chapter-radio.*cv.*LinkedIn.*Instagram.*Privacy/s);
  await page.getByRole('radio', { name: 'Work' }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.caption', { hasText: 'my dog' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.caption', { hasText: 'my dog' })).toBeHidden();
});
