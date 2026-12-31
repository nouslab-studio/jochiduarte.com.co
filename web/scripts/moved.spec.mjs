import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { buildMovedPages, fillTemplate, listMovedAddresses, resolveMovedAddresses } from './moved.mjs';

const SITE_ADDRESS = 'https://jochiduarte.com.co';

/** Every address of the earlier sites, by where it leads. It is written here again so that moved.json cannot lose one. */
const EXPECTED = {
  '/': [
    '/en/',
    '/en/about/',
    '/en/app-maintenance/',
    '/en/contact/',
    '/en/flutter-developer-colombia/',
    '/en/nextjs-supabase-developer/',
    '/en/thanks/',
    '/en/work/',
    '/en/work/duaal/',
    '/en/work/midatacredito/',
    '/en/work/paracelsos-app/',
    '/next/',
  ],
  '/privacy/': ['/en/privacy/'],
  '/es/': [
    '/acerca-de-mi/',
    '/acerca-de-mi/contacto/',
    '/contacto/',
    '/desarrollo-apps-flutter-bogota/',
    '/desarrollo-web-nextjs-supabase/',
    '/gracias/',
    '/next/es/',
    '/portafolio/',
    '/portfolio-item/bilder/',
    '/portfolio-item/bmctv/',
    '/portfolio-item/directv/',
    '/portfolio-item/duaal/',
    '/portfolio-item/finper/',
    '/portfolio-item/free-ticket/',
    '/portfolio-item/gaira-cafe/',
    '/portfolio-item/katari-shoes/',
    '/portfolio-item/live-stereo-picnic/',
    '/portfolio-item/midatacredito/',
    '/portfolio-item/paracelsos-app/',
    '/portfolio-item/pisos-escandinavos/',
    '/portfolio-item/seguro-de-viaje-mundial/',
    '/portfolio-item/seguros-la-equidad/',
    '/portfolio-item/somos-maestros/',
    '/portfolio-item/supernova/',
    '/portfolio-item/traveler-assistance-services/',
    '/portfolio-types/apps/',
    '/portfolio-types/destacado/',
    '/portfolio-types/soporte/',
    '/portfolio-types/web/',
    '/soporte-apps-y-webs/',
    '/sudo/',
  ],
  '/es/privacy/': ['/privacidad/'],
};

const PRIVACY_PAGES = { en: '/privacy/', es: '/es/privacy/' };
const LINK_TEXTS = { en: 'Go to my site', es: 'Ir a mi web' };

const expected = Object.entries(EXPECTED).flatMap(([to, addresses]) =>
  addresses.map((from) => ({ from, to, language: to.startsWith('/es/') ? 'es' : 'en' })),
);
const pages = await buildMovedPages();

const readPage = (address) => pages.get(`${address.slice(1)}index.html`);

const findScripts = (page) => [...page.matchAll(/<script\b[^>]*>(.*?)<\/script>/gs)].map(([, script]) => script);

const withoutNoScript = (page) => page.replace(/<noscript>.*?<\/noscript>/gs, '');

/** Runs the script of a page and gives every address it leads to, which must be only one. */
function runScript(page, address) {
  const { pathname, search, hash } = new URL(address, SITE_ADDRESS);
  const destinations = [];
  const location = { pathname, search, hash, replace: (to) => destinations.push(to) };
  for (const script of findScripts(page)) runInNewContext(script, { location }, { timeout: 1000 });
  return destinations;
}

test('the earlier sites left 45 addresses, and the list has each one with its destination', async () => {
  const byAddress = (one, other) => (one.from < other.from ? -1 : 1);
  const listed = [...(await listMovedAddresses())].sort(byAddress);
  expect(expected).toHaveLength(45);
  expect(listed).toEqual(expected.map(({ from, to }) => ({ from, to })).sort(byAddress));
});

test('there is a page for each address, the one for those that do not exist, and no other', () => {
  const paths = expected.map(({ from }) => `${from.slice(1)}index.html`);
  expect([...pages.keys()].sort()).toEqual([...paths, '404.html'].sort());
});

test.each(expected)('$from leads to $to, in its language', ({ from, to, language }) => {
  const page = readPage(from);
  expect(runScript(page, from)).toEqual([to]);
  expect(page).toContain(`<html lang="${language}">`);
  expect(page).toContain('<title>Jochi Duarte</title>');
  expect(page).toContain('<meta name="viewport" content="width=device-width, initial-scale=1" />');
  expect(page).toContain(`<link rel="canonical" href="${SITE_ADDRESS}${to}" />`);
  expect(page).toContain(`<a href="${to}">${LINK_TEXTS[language]}</a>`);
});

test.each(expected)('$from leads to $to without scripts, and only then', ({ from, to }) => {
  const page = readPage(from);
  expect(page).toContain(`<noscript><meta http-equiv="refresh" content="0; url=${to}" /></noscript>`);
  expect(withoutNoScript(page)).not.toContain('http-equiv="refresh"');
});

test.each(expected)('$from keeps the query, and of the # only the privacy page', ({ from, to, language }) => {
  const page = readPage(from);
  const privacyPage = PRIVACY_PAGES[language];
  expect(runScript(page, `${from}?utm_source=cv&x=1`)).toEqual([`${to}?utm_source=cv&x=1`]);
  expect(runScript(page, `${from}#privacy`)).toEqual([privacyPage]);
  expect(runScript(page, `${from}?utm_source=cv#privacy`)).toEqual([`${privacyPage}?utm_source=cv`]);
  expect(runScript(page, `${from}#message`)).toEqual([to]);
  expect(runScript(page, `${from}?utm_source=cv#message`)).toEqual([`${to}?utm_source=cv`]);
});

test.each([
  ['/es', '/es/'],
  ['/es/', '/es/'],
  ['/es/x', '/es/'],
  ['/es/x/y/z/', '/es/'],
  ['/estate', '/'],
  ['/x/es/', '/'],
  ['/x/y/z', '/'],
  ['/en/x/', '/'],
])('an address that does not exist, %s, leads to %s', (address, to) => {
  expect(runScript(pages.get('404.html'), address)).toEqual([to]);
});

test('404.html is not indexed, and without scripts it leads to the main screen and offers both languages', () => {
  const page = pages.get('404.html');
  expect(page).toContain('<meta name="robots" content="noindex" />');
  expect(page).toContain('<a href="/" lang="en" hreflang="en">Go to my site</a>');
  expect(page).toContain('<a href="/es/" lang="es" hreflang="es">Ir a mi web</a>');
  expect(page).toContain('<noscript><meta http-equiv="refresh" content="0; url=/" /></noscript>');
  expect(withoutNoScript(page)).not.toContain('http-equiv="refresh"');
});

test('each page runs its one script by its hash, and says so before it', () => {
  for (const [path, page] of pages) {
    const scripts = findScripts(page);
    expect(scripts, path).toHaveLength(1);
    const hash = `sha256-${createHash('sha256').update(scripts[0]).digest('base64')}`;
    const [policy, scriptRule] = page.match(
      /http-equiv="Content-Security-Policy"\s+content="[^"]*?script-src ([^;"]*)/,
    );
    expect(scriptRule, path).toBe(`'${hash}'`);
    expect(page.indexOf(policy), path).toBeLessThan(page.indexOf('<script>'));
    expect(page, path).toContain("default-src 'none'");
  }
});

test('no page asks for anything from elsewhere, nor depends on how deep it is', () => {
  for (const [path, page] of pages) {
    const addresses = [...page.matchAll(/(?:href|src|action)="([^"]*)"|url=([^"]*)"/g)].map(
      (match) => match[1] ?? match[2],
    );
    expect(addresses.length, path).toBeGreaterThan(0);
    for (const address of addresses) expect(address, path).toMatch(/^(https:\/\/jochiduarte\.com\.co)?\/(?!\/)/);
    expect(page.replaceAll(`${SITE_ADDRESS}/`, ''), path).not.toMatch(/https?:|@import|url\(/);
  }
});

test('the address of the site is the one that the rest of the site uses', async () => {
  const config = await readFile(new URL('../src/app/core/config/app-config.ts', import.meta.url), 'utf8');
  expect(config).toContain(`siteAddress: '${SITE_ADDRESS}'`);
});

test.each([
  ['an address twice', { en: { home: ['en/about', 'en/about'] } }, 'en/about'],
  ['an address in two places', { en: { home: ['sudo'] }, es: { privacy: ['sudo'] } }, 'sudo'],
  ['a slash at the start', { en: { home: ['/en/work'] } }, '/en/work'],
  ['a slash at the end', { en: { home: ['en/work/'] } }, 'en/work/'],
  ['an empty address', { en: { home: [''] } }, '«»'],
  ['a way out of the folder', { en: { home: ['../en'] } }, '../en'],
  ['a page of the new site', { es: { home: ['es/privacy'] } }, 'es/privacy'],
  ['a language that does not exist', { fr: { home: ['fr'] } }, 'fr'],
  ['a destination that does not exist', { es: { message: ['contacto'] } }, 'message'],
  ['a destination that every object has', { es: { toString: ['contacto'] } }, 'toString'],
])('a list with %s stops the build and says which one', (_, moved, culprit) => {
  expect(() => resolveMovedAddresses(moved)).toThrow(culprit);
});

test('what goes into a page is escaped, in the HTML and in its script', () => {
  const text = `"'<&>\\</script>`;
  const page = fillTemplate(`<p title="{{text}}">{{text}}</p><script>location.replace('{{text}}');</script>`, { text });
  expect(page).toContain('<p title="&quot;&#39;&lt;&amp;&gt;\\&lt;/script&gt;">');
  expect(findScripts(page)).toHaveLength(1);
  expect(runScript(page, '/')).toEqual([text]);
});

test.each(['<p></p>', '<script></script><script></script>'])(
  'a template without exactly one script stops: %s',
  (html) => {
    expect(() => fillTemplate(html, {})).toThrow('one script');
  },
);

test('a template that asks for a value that does not exist stops the build and says which one', () => {
  expect(() => fillTemplate('<p>{{nothing}}</p><script></script>', {})).toThrow('nothing');
});
