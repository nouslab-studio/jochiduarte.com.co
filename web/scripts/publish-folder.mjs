// What `publish.mjs` joins and checks, apart from it so that it is tested without building the site.

const LANGUAGE_FOLDER = 'es/';
const CV = 'assets/cv/jose-luis-duarte-cv.pdf';
/** Where the CV was in the site that was tried under /next/. */
const OLD_CV = `next/${CV}`;
/** The page that Angular writes for a server that does not exist here. */
const UNUSED = /(^|\/)index\.csr\.html$/;
const HOMES = ['index.html', 'es/index.html'];
const PRIVACY_PAGES = ['privacy/index.html', 'es/privacy/index.html'];
const REFERENCES = /(?:href|src|srcset|content|imagesrcset)="([^"]*)"/g;
const TEXT_FILES = /\.(html|m?js|css|json|txt|xml|svg)$/;
const STYLE_FILES = /url\(["']?([^"')]+)["']?\)/g;

/**
 * What a visitor downloads at most, in bytes: the limits that the architecture sets. The code alone has a tighter one in
 * `angular.json`: what its first build weighed (239.4 kB) and a fifth more.
 */
export const LIMITS = {
  phoneLayers: 1_000_000,
  computerLayers: 1_500_000,
  gestures: 1_000_000,
  codeAndLetters: 500_000,
};

/**
 * Everything that is published, by its path: what Angular built, the small pages of the old addresses, the files that the
 * site of before asks for and the CV in its two addresses.
 * @throws {Error} When an old address has the path of a page of the site.
 */
export function joinSite({ built, copied, moved, before }) {
  // Angular repeats in the folder of the other language what is the same for both.
  const repeated = new Set([...copied].map((path) => `${LANGUAGE_FOLDER}${path}`));
  const site = new Map([...built].filter(([path]) => !repeated.has(path) && !UNUSED.test(path)));
  for (const [path, page] of moved) {
    if (site.has(path)) throw new Error(`An old address would replace a page of the site: ${path}`);
    site.set(path, Buffer.from(page));
  }
  // Whoever had the page of before open, or saved, still asks for its files.
  for (const [path, file] of before) if (!site.has(`assets/${path}`)) site.set(`assets/${path}`, file);
  site.set(OLD_CV, site.get(CV));
  return site;
}

const read = (site, path) => site.get(path)?.toString('utf8') ?? '';

/** The files of the site that a page names, by their path. */
function listReferences(site, page) {
  const base = page.startsWith(LANGUAGE_FOLDER) ? `/${LANGUAGE_FOLDER}` : '/';
  const named = [...read(site, page).matchAll(REFERENCES)]
    .flatMap(([, value]) => value.split(/,\s+/).map((part) => part.trim().split(/\s+/)[0]))
    .filter((address) =>
      /^(\/|\.\/|https:\/\/jochiduarte\.com\.co\/)|\.(js|css|webp|jpg|svg|pdf|woff2)$|^privacy\/$/.test(address),
    );
  return [...new Set(named.map((address) => new URL(address, `https://jochiduarte.com.co${base}`).pathname.slice(1)))];
}

const isThere = (site, path) => site.has(path) || site.has(`${path}index.html`);

/** The addresses of the site that its own pages and styles name and that are not published. */
export function listBroken(site) {
  const pages = [...HOMES, ...PRIVACY_PAGES];
  const inPages = pages.flatMap((page) =>
    listReferences(site, page)
      .filter((path) => !isThere(site, path))
      .map((path) => `${page} names ${path}, which is not there`),
  );
  const inStyles = pages.flatMap((page) =>
    [...read(site, page).matchAll(STYLE_FILES)]
      .map(([, address]) => address)
      .filter((address) => address.startsWith('/') && !site.has(address.slice(1)))
      .map((address) => `the styles of ${page} name ${address}, which is not there`),
  );
  const missing = pages.filter((page) => !site.has(page)).map((page) => `there is no ${page}`);
  return [...missing, ...inPages, ...inStyles];
}

/** A text without what separates the digits of a phone, so that it is found however it is written. */
const joinDigits = (text) => text.replace(/&nbsp;|&#160;|[\s().-]/g, '');

/** The privacy pages and what only they use. */
function listPrivacyFiles(site) {
  const inHomes = new Set(HOMES.flatMap((home) => listReferences(site, home)));
  const named = PRIVACY_PAGES.flatMap((page) => listReferences(site, page)).filter((path) => !inHomes.has(path));
  return new Set([...PRIVACY_PAGES, ...named]);
}

/**
 * Every file of text with the e-mail or the phone, besides those of the privacy page: whoever gathers them would find them.
 * A PDF is not read, because its text is compressed: `listWrongCvs` compares the CV with the approved one instead.
 */
export function listLeaks(site) {
  const contacts = [...read(site, PRIVACY_PAGES[0]).matchAll(/href="(mailto|tel):([^"]+)"/g)];
  // Without the code of the country, which is not always written.
  const phone = contacts.find(([, kind]) => kind === 'tel')?.[2].replace(/^\+57/, '');
  const email = contacts.find(([, kind]) => kind === 'mailto')?.[2];
  if (!phone || !email) return ['the privacy page does not have one e-mail and one phone'];
  const allowed = listPrivacyFiles(site);
  const isLeaking = (text) => text.includes(email) || joinDigits(text).includes(phone);
  return [...site.keys()]
    .filter((path) => TEXT_FILES.test(path) && !allowed.has(path) && isLeaking(read(site, path)))
    .map((path) => `${path} has the e-mail or the phone`);
}

/** The pages with a script written inside: their own policy only lets the files of the site run, so it would do nothing. */
export function listBlockedScripts(site) {
  const isBlocked = ([, attributes]) => !/\ssrc=|type="application\/json"/.test(attributes);
  return [...HOMES, ...PRIVACY_PAGES]
    .filter((page) => [...read(site, page).matchAll(/<script\b([^>]*)>/g)].some(isBlocked))
    .map((page) => `${page} has a script inside, and its policy blocks it`);
}

/** Whether the approved CV is what both of its addresses give. */
export function listWrongCvs(site, approved) {
  return [CV, OLD_CV]
    .filter((path) => !site.get(path)?.equals(approved))
    .map((path) => `${path} is not the approved CV`);
}

const sum = (site, paths) => paths.reduce((total, path) => total + (site.get(path)?.length ?? 0), 0);

/** What is downloaded on each kind of screen, at the largest size of each picture, in bytes. */
export function weigh(site) {
  const layers = (shape) =>
    ['backdrop', 'shutter']
      .map((name) => `scene/${name}-${shape}.webp`)
      .concat('scene/jochi.webp', 'scene/django.webp');
  const gestures = (kind) => [...site.keys()].filter((path) => path.startsWith('gestures/') && path.endsWith(kind));
  const code = listReferences(site, HOMES[0]).filter((path) => /\.(js|css|woff2)$/.test(path));
  return {
    phoneLayers: sum(site, layers('tall')),
    computerLayers: sum(site, layers('wide')),
    // Each browser downloads only one of the two kinds.
    gestures: Math.max(sum(site, gestures('.mov')), sum(site, gestures('.webm'))),
    codeAndLetters: sum(site, code),
  };
}

/** What weighs more than its limit. */
export function listHeavy(weights, limits = LIMITS) {
  return Object.entries(limits)
    .filter(([name, limit]) => weights[name] > limit)
    .map(([name, limit]) => `${name} weighs ${weights[name]} bytes, and its limit is ${limit}`);
}
