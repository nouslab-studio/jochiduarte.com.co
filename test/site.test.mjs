import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import test from 'node:test';
import { buildSite, readConfig } from '../scripts/build.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
const config = await readConfig();
const site = await buildSite(config);
const templates = await Promise.all(['index.html', '404.html', 'moved.html'].map(read));
const english = JSON.parse(await read('i18n/en.json'));
const spanish = JSON.parse(await read('i18n/es.json'));
const PAGES = ['index.html', 'es/index.html'];
const ADDRESS = 'https://jochiduarte.com.co/';
const OTHER_SITES = [config.lab.address, config.rose.address];
const scripts = await Promise.all(
  (await readdir(new URL('../src/js/', import.meta.url))).map((name) => read(`js/${name}`)),
);

/** The address of every text: 'entrance.enter', 'room.greeting'... */
const listKeys = (branch, prefix = '') =>
  Object.entries(branch).flatMap(([name, value]) =>
    typeof value === 'string' ? [prefix + name] : listKeys(value, `${prefix + name}.`),
  );

const findText = (texts, key) => key.split('.').reduce((branch, name) => branch[name], texts);

const readPage = (path) => site.get(path).toString();

/** The file an address leads to, as a path from the root. A folder is served by its index.html. */
function resolveAddress(path, address) {
  if (address.includes(':')) return address;
  const bare = address.replace(/#[\w-]*$/, '').replace(/\?v=\w+$/, '');
  const from = bare.startsWith('/') ? '.' : posix.dirname(path);
  const file = posix.join(from, bare);
  if (!bare.endsWith('/')) return file;
  return posix.join(file, 'index.html');
}

/** The width and the height that a JPEG says in its frame header, after the segments that come before it. */
function readJpegSize(image) {
  const FRAME_MARKERS = [0xc0, 0xc2];
  let at = 2;
  while (!FRAME_MARKERS.includes(image[at + 1])) at += 2 + image.readUInt16BE(at + 2);
  return [image.readUInt16BE(at + 7), image.readUInt16BE(at + 5)];
}

/**
 * The files a page, a style or a script asks for. The alternates and the canonical only tell search engines which page is
 * which, and a link to the same page, to an email, to the lab or to ROSE's page asks for nothing.
 */
function listRequests(path, content) {
  const pattern = /(?:src|href)="([^"]+)"|url\('([^']+)'\)|from '([^']+)'|url=([^"]+)"/g;
  const withoutNames = content.replace(/<link rel="(alternate|canonical)"[^>]*>/g, '');
  return [...withoutNames.matchAll(pattern)]
    .map((match) => match.slice(1).find(Boolean))
    .filter((address) => !/^(#|mailto:)/.test(address) && !OTHER_SITES.includes(address))
    .map((address) => resolveAddress(path, address));
}

test('search engines may come in, and each page says its own address', () => {
  assert.equal(site.get('robots.txt').toString().includes('Disallow: /\n'), false);
  for (const path of PAGES) {
    assert.equal(readPage(path).includes('noindex'), false, path);
    assert.ok(readPage(path).includes(`<link rel="canonical" href="${ADDRESS}${path.replace('index.html', '')}" />`));
  }
});

test('the sitemap has the two pages, with the same alternates as they do', () => {
  const sitemap = site.get('sitemap.xml').toString();
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, address]) => address);
  assert.deepEqual(addresses, [ADDRESS, `${ADDRESS}es/`]);
  const listAlternates = (content) => content.match(/rel="alternate" hreflang="[^"]+" href="[^"]+"/g);
  const alternates = PAGES.flatMap((path) => listAlternates(readPage(path)));
  assert.equal(alternates.length, 6);
  assert.deepEqual(listAlternates(sitemap), alternates);
  assert.ok(site.get('robots.txt').toString().includes(`Sitemap: ${ADDRESS}sitemap.xml`));
});

test('the icon that browsers look for at the root is the one of the pages', () => {
  const HEADER_BYTES = 22;
  const icon = site.get('favicon.ico');
  assert.deepEqual([...icon.subarray(0, 4)], [0, 0, 1, 0]);
  assert.ok(icon.subarray(HEADER_BYTES).equals(site.get('assets/img/icon.png')));
});

test('each page loads the language script before its styles', () => {
  for (const path of PAGES) {
    const page = readPage(path);
    const chooser = page.search(/<script src="[^"]*assets\/js\/language\.js\?v=\w+"><\/script>/);
    assert.ok(chooser !== -1 && chooser < page.indexOf('rel="stylesheet"'), path);
  }
});

test('each page says its language, and both name the same addresses for each one', () => {
  const listAlternates = (page) =>
    [...page.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g)].map(([, ...pair]) => pair);
  const [englishPage, spanishPage] = PAGES.map(readPage);
  assert.match(englishPage, /<html lang="en">/);
  assert.match(spanishPage, /<html lang="es">/);
  assert.deepEqual(listAlternates(englishPage), [
    ['en', ADDRESS],
    ['es', `${ADDRESS}es/`],
    ['x-default', ADDRESS],
  ]);
  assert.deepEqual(listAlternates(spanishPage), listAlternates(englishPage));
});

test('each page has a link to the other language, which needs no scripts', () => {
  const findOther = (path) => {
    const [, address, language] = readPage(path).match(/id="other-language"\s[^>]*href="([^"]+)"\s+hreflang="([^"]+)"/);
    return [resolveAddress(path, address), language];
  };
  assert.deepEqual(findOther('index.html'), ['es/index.html', 'es']);
  assert.deepEqual(findOther('es/index.html'), ['index.html', 'en']);
});

test('everything the site asks for is in the site, and nothing comes from elsewhere', () => {
  for (const [path, content] of site) {
    if (!/\.(html|css|js)$/.test(path)) continue;
    for (const request of listRequests(path, content.toString())) {
      assert.ok(site.has(request), `${path} asks for ${request}`);
    }
  }
});

test('every script and style is asked for by the same version, so a new page never gets the old ones', () => {
  const versions = new Set();
  let requests = 0;
  for (const [path, content] of site) {
    if (!/\.(html|js)$/.test(path)) continue;
    for (const [, version] of content.toString().matchAll(/\/[\w-]+\.(?:js|css)(\?v=[0-9a-f]{8})?["']/g)) {
      versions.add(version);
      requests += 1;
    }
  }
  assert.ok(requests > PAGES.length);
  assert.equal(versions.size, 1);
  assert.equal(versions.has(undefined), false);
});

test('the name leads home, and needs no scripts', () => {
  for (const [path, { name }] of [
    ['index.html', english],
    ['es/index.html', spanish],
  ]) {
    assert.ok(readPage(path).includes(`<h1><a href="#">${name}</a></h1>`), path);
  }
});

test('each page has its own icons, for the tab and for the phone', () => {
  for (const path of PAGES) {
    for (const [rel, size] of [
      ['icon', 96],
      ['apple-touch-icon', 180],
    ]) {
      const [, address] = readPage(path).match(new RegExp(`<link rel="${rel}" href="([^"]+)"`));
      const image = site.get(resolveAddress(path, address));
      assert.equal(image.subarray(1, 4).toString(), 'PNG', address);
      assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [size, size], address);
    }
  }
});

test('each page has what chats and networks show when it is shared, in its language', () => {
  for (const [path, texts] of [
    ['index.html', english],
    ['es/index.html', spanish],
  ]) {
    const page = readPage(path);
    const tags = [...page.matchAll(/<meta property="og:([\w:]+)" content="([^"]*)" \/>/g)].map(([, ...pair]) => pair);
    const image = `assets/img/share-${texts.language}.jpg`;
    assert.deepEqual(Object.fromEntries(tags), {
      type: 'website',
      url: ADDRESS + path.replace('index.html', ''),
      title: texts.name,
      description: texts.share.description,
      locale: texts.share.locale,
      image: ADDRESS + image,
      'image:width': '1200',
      'image:height': '630',
      'image:alt': texts.share.picture,
    });
    assert.ok(page.includes(`<meta name="description" content="${texts.share.description}" />`), path);
    // Some chats leave out a picture that weighs more.
    assert.ok(site.get(image).length < 300_000, image);
    assert.deepEqual(readJpegSize(site.get(image)), [1200, 630], image);
  }
});

test('the CV is a link to a PDF in all its places, so it needs no scripts', () => {
  for (const path of PAGES) {
    const page = readPage(path);
    const downloads = [...page.matchAll(/<a\s[^>]*\bdownload>/g)].map(([link]) => link.match(/href="([^"]+)"/)[1]);
    assert.equal(downloads.length, 4);
    for (const address of downloads) {
      assert.equal(site.get(resolveAddress(path, address)).subarray(0, 5).toString(), '%PDF-', address);
    }
    assert.match(page, /<noscript><link rel="stylesheet" href="[^"]*\/no-script\.css\?v=\w+" \/><\/noscript>/);
  }
});

test('the other two signs are links to places of the page, so they need no scripts', () => {
  for (const path of PAGES) {
    const page = readPage(path);
    const signs = [...page.matchAll(/<a class="sign [^"]*" href="(#[^"]+)">/g)].map(([, address]) => address);
    assert.deepEqual(signs, ['#message', '#lab']);
    const links = [...page.matchAll(/<a\s[^>]*href="#([^"]+)"/g)].map(([, place]) => place);
    // The room is what is left when no place is open.
    for (const place of links.filter((link) => link !== 'room')) {
      assert.match(page, new RegExp(`<section id="${place}" class="place[ "]`), place);
    }
  }
});

test('the message can be sent without scripts, and the visitor comes back to the same language', () => {
  for (const path of PAGES) {
    const page = readPage(path);
    assert.match(page, /<form id="message-form" action="https:\/\/api\.web3forms\.com\/submit" method="post">/);
    assert.match(page, new RegExp(`name="access_key" value="${config.form.key}"`));
    for (const name of ['name', 'email', 'message']) {
      assert.match(page, new RegExp(`<(input|textarea) [^>]*name="${name}"[^>]* required( /)?>`), name);
    }
    // It is there with scripts too, in case they did not start: no one ends up in a page of the service.
    const withScripts = page.replace(/<noscript>.*?<\/noscript>/gs, '');
    const [, back] = withScripts.match(/<input id="message-return" type="hidden" name="redirect" value="([^"]+)" \/>/);
    assert.equal(back, `${ADDRESS}${path.replace('index.html', '')}#sent`);
    assert.match(withScripts, /<section id="sent" class="place">/);
  }
});

test('the page leads to the lab only when it is open, and otherwise says that it is not', async () => {
  const { address } = config.lab;
  const [closedSite, openSite] = await Promise.all(
    [false, true].map((isOpen) => buildSite({ ...config, lab: { address, isOpen } })),
  );
  for (const [path, texts] of [
    ['index.html', english],
    ['es/index.html', spanish],
  ]) {
    const closed = closedSite.get(path).toString();
    const open = openSite.get(path).toString();
    assert.equal(closed.replaceAll(config.rose.address, '').includes(address), false, path);
    assert.ok(closed.includes(`>${texts.lab.board}</text>`) && closed.includes(texts.lab.closed), path);
    assert.ok(open.includes(`<a class="action cut" href="${address}">${texts.lab.cross}</a>`), path);
    assert.equal(open.includes(`>${texts.lab.board}</text>`), false, path);
  }
});

test('ROSE is in both pages, and all she leads to is a link, so she works without scripts', () => {
  for (const [path, { rose }] of [
    ['index.html', english],
    ['es/index.html', spanish],
  ]) {
    const [element] = readPage(path).match(/<details id="rose" class="rose">.*?<\/details>/s);
    assert.ok(element.includes(`aria-label="${rose.icon}"`) && element.includes(`alt="${rose.face}"`), path);
    for (const says of [rose.greets, rose.handsOver, rose.introducesHerself]) {
      assert.ok(element.includes(`>${says}</p>`), says);
    }
    const links = [...element.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, ...link]) => link);
    assert.deepEqual(links.slice(1), [
      ['#message', rose.asksMessage],
      ['#lab', rose.asksLab],
      [config.rose.address, rose.asksSite],
    ]);
    assert.equal(links[0][1].trim(), rose.asksCv);
  }
});

test('what ROSE brings is light: her picture and her three gestures', () => {
  const gestures = ['listens', 'celebrates', 'speaks'].map((name) => site.get(`assets/video/${name}.mp4`));
  for (const gesture of gestures) assert.equal(gesture.subarray(4, 8).toString(), 'ftyp');
  const weight = [...gestures, site.get('assets/img/rose.webp')].reduce((sum, { length }) => sum + length, 0);
  assert.ok(weight < 200_000, `${weight} bytes`);
});

test('the wrong door is in both pages, with its words and its way to the room', () => {
  for (const [path, { wrongDoor, room }] of [
    ['index.html', english],
    ['es/index.html', spanish],
  ]) {
    const [door] = readPage(path).match(/<section id="wrong-door" class="place drawn">.*?<\/section>/s);
    assert.ok(door.includes(`>${wrongDoor.title}</h2>`), path);
    assert.ok(door.includes(`alt="${wrongDoor.view}"`), path);
    assert.ok(door.includes(`</i>${wrongDoor.says}</p>`), path);
    assert.ok(door.includes(`<a class="action cut" href="#room">${room.link}</a>`), path);
  }
});

test('the phone is in the privacy policy and nowhere else', () => {
  for (const path of PAGES) {
    const page = readPage(path);
    const [policy] = page.match(/<section id="privacy".*?<\/section>/s);
    assert.equal(policy.split(config.phone).length, 2, path);
    assert.equal(page.split(config.phone).length, 2, path);
  }
});

test('no text is written in the page itself', () => {
  for (const template of templates) {
    // What is written in a script or a style of the page is not shown. The texts for the scripts are still checked.
    const markup = template.replace(/<(script|style)>.*?<\/\1>/gs, '');
    const visible = markup.replace(/<[^>]*>/g, '').replace(/\{\{[\w.]+\}\}/g, '');
    assert.equal(visible.trim(), '');
    for (const [, value] of template.matchAll(/(?:alt|aria-label|title|placeholder)="([^"]*)"/g)) {
      assert.match(value, /^(\{\{[\w.]+\}\})?$/);
    }
  }
});

test('every text is used', () => {
  const code = scripts.join('\n');
  // readCommand answers with the name of these two.
  const answers = ['entrance.denied', 'entrance.unknown'];
  for (const key of listKeys(spanish)) {
    const name = key.split('.').at(-1);
    const isWritten = templates.some((template) => template.includes(`{{${key}}}`));
    const isUsed = isWritten || answers.includes(key) || code.includes(`exts.${name}`);
    assert.ok(isUsed || code.includes(`texts.${key}`), `${key} is not used`);
  }
});

test('both languages have the same texts, and none is empty', () => {
  assert.deepEqual(listKeys(english).sort(), listKeys(spanish).sort());
  for (const texts of [english, spanish]) {
    for (const key of listKeys(texts)) assert.notEqual(findText(texts, key).trim(), '', key);
  }
});

test('no text was left in the other language', () => {
  const sameInBoth = ['name', 'otherLanguage.link', 'cv.link', 'entrance.line', 'room.lab'];
  const isEqual = (key) => findText(english, key) === findText(spanish, key);
  assert.deepEqual(listKeys(spanish).filter(isEqual), sameInBoth);
});
