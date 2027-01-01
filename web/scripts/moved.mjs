// The pages that lead from each address of the earlier sites to this one, and the one for an address that does not exist.
// GitHub Pages cannot redirect, so each address needs a page of its own.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// The same as `siteAddress` in src/app/core/config/app-config.ts, which only Angular can read. A test compares them.
const SITE_ADDRESS = 'https://jochiduarte.com.co';

/** What the pages say in each language, and where its two destinations are. Angular does not build them, nor their texts. */
const LANGUAGES = {
  en: { linkText: 'Go to my site', destinations: { home: '/', privacy: '/privacy/' } },
  es: { linkText: 'Ir a mi web', destinations: { home: '/es/', privacy: '/es/privacy/' } },
};
const SITE_PAGES = Object.values(LANGUAGES).flatMap(({ destinations }) => Object.values(destinations));

const ADDRESS_SHAPE = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/;

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);

/** A text for between the quotes of a script. Without `<`, it cannot close the element that holds the script. */
const escapeScript = (text) => JSON.stringify(text).slice(1, -1).replaceAll("'", '\\u0027').replaceAll('<', '\\u003c');

function fillMarks(part, values, escape) {
  return part.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error(`A page of scripts/moved.mjs has no value for «${name}»`);
    return escape(values[name]);
  });
}

/**
 * Puts the values in the marks of a template, such as `{{to}}`, each one escaped for where it goes. `{{scriptHash}}` is
 * the hash of the template's one script as it ends up in the page, for its Content-Security-Policy.
 * @throws Error when a mark has no value, or when the template does not have exactly one script.
 */
export function fillTemplate(template, values) {
  const parts = template.split(/(?<=<script>)(.*?)(?=<\/script>)/s);
  if (parts.length !== 3) throw new Error('A template of scripts/moved.mjs must have one script');
  const [before, script, after] = parts;
  const filledScript = fillMarks(script, values, escapeScript);
  const scriptHash = `sha256-${createHash('sha256').update(filledScript).digest('base64')}`;
  const fillHtml = (part) => fillMarks(part, { ...values, scriptHash }, escapeHtml);
  return fillHtml(before) + filledScript + fillHtml(after);
}

/** Says what is wrong with an address of the list, or nothing. */
function findProblem(address, from, found) {
  if (!ADDRESS_SHAPE.test(address)) return 'must be small letters, numbers and dashes, with no slash at either end';
  if (SITE_PAGES.includes(from)) return 'is a page of the new site';
  if (found.has(from)) return 'is there twice';
  return null;
}

/**
 * Each address of a list with the shape of `moved.json`, with its language and where it leads, all with their slashes.
 * @throws Error when an address is repeated, badly written or a page of the new site, or when its language or its
 *   destination does not exist. It says which one.
 */
export function resolveMovedAddresses(moved) {
  const found = new Map();
  for (const [language, addressesByDestination] of Object.entries(moved)) {
    if (!Object.hasOwn(LANGUAGES, language)) throw new Error(`moved.json: the language «${language}» does not exist`);
    const { destinations } = LANGUAGES[language];
    for (const [name, addresses] of Object.entries(addressesByDestination)) {
      if (!Object.hasOwn(destinations, name)) throw new Error(`moved.json: the destination «${name}» does not exist`);
      for (const address of addresses) {
        const from = `/${address}/`;
        const problem = findProblem(address, from, found);
        if (problem) throw new Error(`moved.json: «${address}» ${problem}`);
        found.set(from, { from, to: destinations[name], language });
      }
    }
  }
  return [...found.values()];
}

const readOwnFile = (name) => readFile(new URL(name, import.meta.url), 'utf8');

const readMovedAddresses = async () => resolveMovedAddresses(JSON.parse(await readOwnFile('moved.json')));

/** Every address of the earlier sites and where it leads, such as `/en/about/` to `/`. The browser tests go through it. */
export async function listMovedAddresses() {
  return (await readMovedAddresses()).map(({ from, to }) => ({ from, to }));
}

function buildMovedPage(template, { to, language }) {
  const { linkText, destinations } = LANGUAGES[language];
  return fillTemplate(template, {
    language,
    linkText,
    to,
    privacy: destinations.privacy,
    canonical: SITE_ADDRESS + to,
  });
}

function buildMissingPage(template) {
  const { en, es } = LANGUAGES;
  return fillTemplate(template, {
    englishHome: en.destinations.home,
    englishText: en.linkText,
    spanishHome: es.destinations.home,
    spanishText: es.linkText,
  });
}

/**
 * The HTML of each page, by the path of its file from the root of the site: `en/about/index.html`, …, and `404.html`.
 * It writes nothing: `publish.mjs` does.
 */
export async function buildMovedPages() {
  const template = await readOwnFile('moved.html');
  const pages = new Map();
  for (const address of await readMovedAddresses()) {
    pages.set(`${address.from.slice(1)}index.html`, buildMovedPage(template, address));
  }
  pages.set('404.html', buildMissingPage(await readOwnFile('moved-404.html')));
  return pages;
}
