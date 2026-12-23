import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import test from 'node:test';
import { buildSite } from '../scripts/build.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
const site = await buildSite();
const template = await read('index.html');
const texts = JSON.parse(await read('i18n/es.json'));
const scripts = await Promise.all(
  (await readdir(new URL('../src/js/', import.meta.url))).map((name) => read(`js/${name}`)),
);

/** The address of every text: 'entrance.enter', 'room.greeting'... */
const listKeys = (branch, prefix = '') =>
  Object.entries(branch).flatMap(([name, value]) =>
    typeof value === 'string' ? [prefix + name] : listKeys(value, `${prefix + name}.`),
  );

/** The files a page, a style or a script asks for, as paths inside next/. */
function listRequests(path, content) {
  const pattern = /(?:src|href)="([^"]+)"|url\('([^']+)'\)|from '([^']+)'/g;
  return [...content.matchAll(pattern)].map((match) => {
    const address = match[1] ?? match[2] ?? match[3];
    return address.includes(':') ? address : posix.join(posix.dirname(path), address);
  });
}

test('search engines are asked to stay out', () => {
  assert.match(site.get('index.html').toString(), /<meta name="robots" content="noindex" \/>/);
});

test('everything the site asks for is in the site, and nothing comes from elsewhere', () => {
  for (const [path, content] of site) {
    if (!/\.(html|css|js)$/.test(path)) continue;
    for (const request of listRequests(path, content.toString())) {
      assert.ok(site.has(request), `${path} asks for ${request}`);
    }
  }
});

test('the CV is a link to a PDF in all its places, so it needs no scripts', () => {
  const page = site.get('index.html').toString();
  const downloads = [...page.matchAll(/<a\s[^>]*\bdownload>/g)].map(([link]) => link.match(/href="([^"]+)"/)[1]);
  assert.equal(downloads.length, 3);
  for (const path of downloads) assert.equal(site.get(path).subarray(0, 5).toString(), '%PDF-', path);
  assert.match(page, /<noscript><link rel="stylesheet" href="assets\/styles\/no-script\.css" \/><\/noscript>/);
});

test('no text is written in the page itself', () => {
  const visible = template.replace(/<[^>]*>/g, '').replace(/\{\{[\w.]+\}\}/g, '');
  assert.equal(visible.trim(), '');
  for (const [, value] of template.matchAll(/(?:alt|aria-label|title|placeholder)="([^"]*)"/g)) {
    assert.match(value, /^(\{\{[\w.]+\}\})?$/);
  }
});

test('every text is used', () => {
  const code = scripts.join('\n');
  // readCommand answers with the name of these two.
  const answers = ['entrance.denied', 'entrance.unknown'];
  for (const key of listKeys(texts)) {
    const name = key.split('.').at(-1);
    const isUsed = template.includes(`{{${key}}}`) || answers.includes(key) || code.includes(`exts.${name}`);
    assert.ok(isUsed || code.includes(`texts.${key}`), `${key} is not used`);
  }
});

test('no text is empty', () => {
  for (const key of listKeys(texts)) {
    const text = key.split('.').reduce((branch, name) => branch[name], texts);
    assert.notEqual(text.trim(), '', key);
  }
});
