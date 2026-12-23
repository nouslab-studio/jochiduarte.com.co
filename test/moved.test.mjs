import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildSite, readConfig } from '../scripts/build.mjs';

const site = await buildSite(await readConfig());
const moved = JSON.parse(await readFile(new URL('../src/moved.json', import.meta.url), 'utf8'));
const DOMAIN = 'https://jochiduarte.com.co';

/** The two addresses of the old site that are still pages of this one. */
const STILL_HERE = { '/': 'index.html', '/es/': 'es/index.html' };

/** The rest of the old addresses, by the page and the place that each one must lead to. */
const OLD_ADDRESSES = [
  ['/es/#message', ['/contacto/', '/acerca-de-mi/contacto/']],
  ['/es/#privacy', ['/privacidad/']],
  [
    '/es/',
    [
      '/acerca-de-mi/',
      '/desarrollo-apps-flutter-bogota/',
      '/desarrollo-web-nextjs-supabase/',
      '/soporte-apps-y-webs/',
      '/gracias/',
      '/portafolio/',
      '/sudo/',
      '/portfolio-types/apps/',
      '/portfolio-types/destacado/',
      '/portfolio-types/soporte/',
      '/portfolio-types/web/',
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
    ],
  ],
  ['/#message', ['/en/contact/']],
  ['/#privacy', ['/en/privacy/']],
  [
    '/',
    [
      '/en/',
      '/en/about/',
      '/en/app-maintenance/',
      '/en/flutter-developer-colombia/',
      '/en/nextjs-supabase-developer/',
      '/en/thanks/',
      '/en/work/',
      '/en/work/duaal/',
      '/en/work/midatacredito/',
      '/en/work/paracelsos-app/',
    ],
  ],
];

/** The addresses that the new site had while it was being made, whose places are still the same. */
const KEEPING_PLACE = [
  ['/next/', '/'],
  ['/next/es/', '/es/'],
];

const listMoved = () => OLD_ADDRESSES.flatMap(([to, addresses]) => addresses.map((address) => [address, to]));

const fileOf = (address) => `${address.slice(1)}index.html`;

const readPage = (path) => {
  assert.ok(site.has(path), `${path} is not in the site`);
  return site.get(path).toString();
};

const withoutNoScript = (page) => page.replace(/<noscript>.*?<\/noscript>/gs, '');

/** Where the page sends whoever has no script to move them, as an address of the domain. */
function findRefresh(address, page) {
  const [, destination] = page.match(/<meta http-equiv="refresh" content="0; url=([^"]+)" \/>/);
  assert.ok(page.includes(`<a href="${destination}">`), address);
  return new URL(destination, DOMAIN + address);
}

/** Runs the script of the page and says where it sends the visitor. */
function runMove(address, page, location) {
  const [, script] = page.match(/<script>(.*?)<\/script>/s);
  let destination = null;
  runInNewContext(script, { location: { ...location, replace: (to) => (destination = to) } });
  return new URL(destination, DOMAIN + address);
}

const assertLeadsToAPage = ({ pathname, hash }, address) => {
  const page = readPage(fileOf(pathname));
  if (hash) assert.ok(page.includes(`<section id="${hash.slice(1)}" `), `${address} leads to ${hash}`);
};

test('the old site had 45 addresses, and each one is still there', () => {
  const addresses = [...Object.keys(STILL_HERE), ...listMoved().map(([address]) => address)];
  assert.equal(new Set(addresses).size, 45);
  for (const [address, path] of Object.entries(STILL_HERE)) assert.equal(fileOf(address), path);
  for (const address of addresses) assert.ok(site.has(fileOf(address)), address);
});

test('each old address leads to its page and place, which are there, with scripts and without them', () => {
  for (const [address, to] of listMoved()) {
    const page = readPage(fileOf(address));
    const destination = runMove(address, page, { hash: '' });
    assert.equal(destination.pathname + destination.hash, to, address);
    assert.equal(findRefresh(address, page).href, destination.href, address);
    assertLeadsToAPage(destination, address);
    // Not every browser says where a refresh comes from, and the old English pages count on it.
    assert.equal(withoutNoScript(page).includes('http-equiv="refresh"'), false, address);
    assert.ok(page.includes(`<link rel="canonical" href="${DOMAIN}${destination.pathname}" />`), address);
    assert.match(page, new RegExp(`<html lang="${to.startsWith('/es/') ? 'es' : 'en'}">`), address);
  }
});

test('an old anchor does not change where an old address leads', () => {
  const page = readPage('contacto/index.html');
  assert.equal(runMove('/contacto/', page, { hash: '#form' }).hash, '#message');
});

test('the addresses of the site while it was being made keep the place', () => {
  for (const [address, to] of KEEPING_PLACE) {
    const page = readPage(fileOf(address));
    for (const hash of ['', '#privacy', '#message']) {
      const destination = runMove(address, page, { hash });
      assert.equal(destination.pathname + destination.hash, to + hash, address);
      assertLeadsToAPage(destination, address);
    }
    assert.equal(findRefresh(address, page).pathname, to);
  }
});

test('no address moves that is not known here', () => {
  const listed = Object.values(moved).flatMap((places) => Object.values(places).flat());
  const known = [...listMoved(), ...KEEPING_PLACE].map(([address]) => address);
  assert.deepEqual(listed.map((folder) => `/${folder}/`).sort(), known.sort());
});

test('the CV is still at the address it had while the site was being made', () => {
  const cv = site.get('next/assets/cv/jose-luis-duarte-cv.pdf');
  assert.ok(cv.equals(site.get('assets/cv/jose-luis-duarte-cv.pdf')));
});

test('an address that is not there leads to the wrong door, in its language, and is not indexed', () => {
  const page = readPage('404.html');
  for (const [pathname, to] of [
    ['/nothing', '/#wrong-door'],
    ['/en/nothing/at/all/', '/#wrong-door'],
    ['/espresso', '/#wrong-door'],
    ['/es/nada/de/nada/', '/es/#wrong-door'],
  ]) {
    const destination = runMove(pathname, page, { pathname });
    assert.equal(destination.pathname + destination.hash, to, pathname);
    assertLeadsToAPage(destination, pathname);
  }
  assert.equal(findRefresh('/nothing', page).href, `${DOMAIN}/#wrong-door`);
  assert.equal(withoutNoScript(page).includes('http-equiv="refresh"'), false);
  assert.ok(page.includes('<meta name="robots" content="noindex" />'));
});
