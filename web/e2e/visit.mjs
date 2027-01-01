import { expect, test as base } from '@playwright/test';

/** A visit in which nothing may fail behind the page: no error in its code, no file that is not there, no blocked code. */
export const test = base.extend({
  failures: [
    async ({ page }, use) => {
      const failures = [];
      page.on('pageerror', (error) => failures.push(`error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') failures.push(`console: ${message.text()}`);
      });
      page.on('response', (response) => {
        if (response.status() >= 400) failures.push(`${response.status()}: ${response.url()}`);
      });
      await use(failures);
      expect(failures).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Waits until the scene is there: every drawing has arrived and the veil is gone. */
export const waitForScene = (page) => expect(page.locator('html')).not.toHaveClass(/loading/);

/**
 * Waits until Angular has taken the page, when the marks it leaves for itself (`ngh`) are gone. Whoever leaves before cuts
 * its code half way, and Safari writes that down as an error.
 */
export const waitForAngular = (page) => expect(page.locator('[ngh]')).toHaveCount(0);
