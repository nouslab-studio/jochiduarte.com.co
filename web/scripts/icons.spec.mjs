import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url));

describe('the icons of the site', () => {
  it.each([
    ['icon', 'favicon.svg'],
    ['apple-touch-icon', 'icon-phone.png'],
  ])('names the %s in every page', async (rel, file) => {
    expect((await read('src/index.html')).toString()).toContain(`<link rel="${rel}" href="/${file}"`);
    expect((await read(`public/${file}`)).length).toBeGreaterThan(0);
  });

  it('gives the phone a picture of the size it asks for', async () => {
    const picture = await read('public/icon-phone.png');
    expect(picture.subarray(1, 4).toString()).toBe('PNG');
    expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([180, 180]);
  });
});
