import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { buildSite, fillTemplate, findOutdated, nameVersion, readConfig } from '../scripts/build.mjs';

test('the texts take their places, safe for HTML', () => {
  assert.equal(
    fillTemplate('<p>{{room.sign}}</p>', { room: { sign: 'A & "B" <i>' } }),
    '<p>A &amp; &quot;B&quot; &lt;i&gt;</p>',
  );
});

test('a page can also ask for what is its own, which the scripts do not get', () => {
  const filled = fillTemplate('{{page.assets}} {{texts}}', { sign: 'A' }, { assets: '../assets' });
  assert.equal(filled, '../assets {"sign":"A"}');
});

test('a text that is missing stops the build', () => {
  assert.throws(() => fillTemplate('{{room.sign}}', { room: {} }), /Missing text: room\.sign/);
  assert.throws(() => fillTemplate('{{room}}', { room: {} }), /Missing text: room/);
});

test('a part of the page stays or goes with its mark', () => {
  const template =
    '<!-- when page.isOpen --><a>{{go}}</a>\n<!-- end --><!-- unless page.isOpen --><p>{{wait}}</p><!-- end -->';
  const texts = { go: 'Go', wait: 'Wait' };
  assert.equal(fillTemplate(template, texts, { isOpen: true }), '<a>Go</a>\n');
  assert.equal(fillTemplate(template, texts, { isOpen: false }), '<p>Wait</p>');
  assert.throws(() => fillTemplate(template, texts, {}), /Missing mark: page\.isOpen/);
});

test('the texts for the scripts cannot close their element', () => {
  const filled = fillTemplate('{{texts}}', { sign: '</script>' });
  assert.equal(filled.includes('</script>'), false);
  assert.deepEqual(JSON.parse(filled), { sign: '</script>' });
});

test('the version changes with any script or style, and with nothing else', () => {
  const nameWith = (changes) =>
    nameVersion(new Map(Object.entries({ 'a.js': 'a', 'b.css': 'b', 'c.webp': 'c', ...changes })));
  const version = nameWith({});
  assert.match(version, /^[0-9a-f]{8}$/);
  assert.equal(nameWith({ 'c.webp': 'new' }), version);
  for (const changes of [{ 'a.js': 'new' }, { 'b.css': 'new' }, { 'd.js': '' }]) {
    assert.notEqual(nameWith(changes), version);
  }
});

test('what is built is what src/ produces', async () => {
  assert.deepEqual(await findOutdated(await buildSite(await readConfig())), []);
});

test('a missing, changed or left over file is outdated', async () => {
  const site = await buildSite(await readConfig());
  site.set('index.html', Buffer.from('changed'));
  site.set('new.txt', Buffer.from(''));
  site.delete('assets/js/main.js');
  assert.deepEqual(await findOutdated(site), ['assets/js/main.js', 'index.html', 'new.txt']);
});

test('the root has the site and what builds it, and nothing else', async () => {
  const site = await buildSite(await readConfig());
  const built = new Set([...site.keys()].map((path) => path.split('/')[0]));
  const names = await readdir(new URL('..', import.meta.url));
  const others = names.filter((name) => !name.startsWith('.') && !built.has(name));
  // `web` is the new site, which GitHub builds apart: this one never touches it.
  const work = ['CNAME', 'README.md', 'eslint.config.mjs', 'package.json', 'scripts', 'src', 'test', 'web'];
  assert.deepEqual(others.sort(), work);
});

test('the domain is still the same', async () => {
  assert.equal((await readFile(new URL('../CNAME', import.meta.url), 'utf8')).trim(), 'jochiduarte.com.co');
});
