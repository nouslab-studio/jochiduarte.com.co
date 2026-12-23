// Builds the site from src/ into the root of the repository, which is what GitHub Pages serves.
// With --check it only says whether what is built is up to date.
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SOURCE = join(ROOT, 'src');
const ASSET_FOLDERS = ['cv', 'fonts', 'img', 'js', 'styles'];
const SITE_ADDRESS = 'https://jochiduarte.com.co/';
const LANGUAGES = [
  { code: 'en', folder: '' },
  { code: 'es', folder: 'es/' },
];
const CV = 'assets/cv/jose-luis-duarte-cv.pdf';
// The site was made under next/, and whoever got the CV's address then still has it.
const EARLIER_CV = `next/${CV}`;

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text) => text.replace(/[&<>"]/g, (character) => HTML_ESCAPES[character]);

/** The texts as JSON that cannot close the script element that holds it. */
const embedJson = (texts) => JSON.stringify(texts).replaceAll('<', '\\u003c');

/** The configuration, where the page is, and where it finds the assets and the page in the other language. */
function describePage({ code, folder }, config) {
  const root = folder === '' ? '' : '../';
  const other = LANGUAGES.find((language) => language.code !== code);
  return {
    ...config,
    site: SITE_ADDRESS,
    address: SITE_ADDRESS + folder,
    assets: `${root}assets`,
    other: { code: other.code, address: root + other.folder },
  };
}

const findValue = (values, key) => key.split('.').reduce((branch, name) => branch?.[name], values);

/** Leaves out the parts that do not apply: <!-- when page.lab.isOpen -->...<!-- end -->, or unless instead of when. */
function choosePartsOf(template, values) {
  return template.replace(/<!-- (when|unless) ([\w.]+) -->(.*?)<!-- end -->/gs, (...match) => {
    const [, word, key, part] = match;
    const isOn = findValue(values, key);
    if (typeof isOn !== 'boolean') throw new Error(`Missing mark: ${key}`);
    return isOn === (word === 'when') ? part : '';
  });
}

/**
 * Puts the texts in the template: {{entrance.enter}} is one text and {{texts}} is all of them, for the scripts.
 * What starts with page, such as {{page.assets}}, comes from the page's own description.
 */
export function fillTemplate(template, texts, page = {}) {
  const values = { ...texts, page };
  return choosePartsOf(template, values).replace(/\{\{([\w.]+)\}\}/g, (_, key) => {
    if (key === 'texts') return embedJson(texts);
    const text = findValue(values, key);
    if (typeof text !== 'string') throw new Error(`Missing text: ${key}`);
    return escapeHtml(text);
  });
}

async function listFiles(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

export const readConfig = async () => JSON.parse(await readFile(join(SOURCE, 'config.json'), 'utf8'));

async function readAssets() {
  const assets = new Map();
  for (const folder of ASSET_FOLDERS) {
    for (const file of await listFiles(join(SOURCE, folder))) {
      assets.set(join('assets', relative(SOURCE, file)), await readFile(file));
    }
  }
  return assets;
}

/** The files that browsers and search engines look for at the root, such as robots.txt. They go as they are. */
async function readRootFiles() {
  const folder = join(SOURCE, 'root');
  const files = new Map();
  for (const name of await readdir(folder)) files.set(name, await readFile(join(folder, name)));
  return files;
}

/** A name for the scripts and the styles as they are now: it changes when any of them does. */
export function nameVersion(assets) {
  const hash = createHash('sha256');
  for (const path of [...assets.keys()].filter((name) => /\.(js|css)$/.test(name)).sort()) {
    hash.update(path).update(assets.get(path));
  }
  return hash.digest('hex').slice(0, 8);
}

/**
 * Asks for the scripts and the styles by their version. Browsers keep files for ten minutes, and a new page would not
 * work with the old scripts of someone who had already come in. The other way around can still happen: a kept page gets
 * the new scripts, because the server ignores the version. So the scripts have to work with the page before theirs.
 */
const addVersion = (content, version) => content.replace(/(\/[\w-]+\.(?:js|css))(?=["'])/g, `$1?v=${version}`);

const readSource = (path) => readFile(join(SOURCE, path), 'utf8');

const readJson = async (path) => JSON.parse(await readSource(path));

/** The folders of one language that had a page before and now only lead to one of this site. */
const listOldAddresses = ({ places, keepingPlace }, code) => [
  ...Object.entries(places[code]).flatMap(([place, folders]) =>
    folders.map((folder) => ({ folder, place, keepsPlace: false })),
  ),
  ...keepingPlace[code].map((folder) => ({ folder, place: '', keepsPlace: true })),
];

/** A page for each old address, because the server cannot redirect. Its way there is relative, to work on any host. */
async function buildMovedPages(texts) {
  const template = await readSource('moved.html');
  const moved = await readJson('moved.json');
  const pages = new Map();
  for (const { code, folder: languageFolder } of LANGUAGES) {
    for (const { folder, place, keepsPlace } of listOldAddresses(moved, code)) {
      const destination = '../'.repeat(folder.split('/').length) + languageFolder + place;
      const page = { address: SITE_ADDRESS + languageFolder, destination, keepsPlace };
      pages.set(join(folder, 'index.html'), Buffer.from(fillTemplate(template, texts[code], page)));
    }
  }
  return pages;
}

/** The page of each language, the ones of the old addresses and the one for an address that is not there. */
async function buildPages(config, version) {
  const template = await readSource('index.html');
  const texts = {};
  const pages = new Map();
  for (const language of LANGUAGES) {
    texts[language.code] = await readJson(`i18n/${language.code}.json`);
    const page = fillTemplate(template, texts[language.code], describePage(language, config));
    pages.set(join(language.folder, 'index.html'), Buffer.from(addVersion(page, version)));
  }
  // One page for both languages: GitHub Pages has only one, and its script finds the way in the right one.
  pages.set('404.html', Buffer.from(fillTemplate(await readSource('404.html'), texts.en)));
  return new Map([...pages, ...(await buildMovedPages(texts))]);
}

/** Every file of the built site, by its path from the root. */
export async function buildSite(config) {
  const site = new Map([...(await readAssets()), ...(await readRootFiles())]);
  const version = nameVersion(site);
  for (const [path, content] of site) {
    if (path.endsWith('.js')) site.set(path, Buffer.from(addVersion(content.toString(), version)));
  }
  site.set(EARLIER_CV, site.get(CV));
  return new Map([...site, ...(await buildPages(config, version))]);
}

/** The content of the files that are there, by their paths. */
async function readBuiltFiles(paths) {
  const files = new Map();
  for (const path of paths) {
    try {
      files.set(path, await readFile(join(ROOT, path)));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return files;
}

/** What is in the folders of the site: they belong to the build, so a file that it does not produce is left over. */
async function listOwnFolders(site) {
  const inFolders = [...site.keys()].filter((path) => path.includes('/'));
  const folders = new Set(inFolders.map((path) => path.split('/')[0]));
  const paths = [];
  for (const folder of folders) {
    if (!existsSync(join(ROOT, folder))) continue;
    for (const file of await listFiles(join(ROOT, folder))) paths.push(relative(ROOT, file));
  }
  return paths;
}

/** The paths where what is built differs from what src/ produces: missing, changed or left over. */
export async function findOutdated(site) {
  const paths = new Set([...site.keys(), ...(await listOwnFolders(site))]);
  const built = await readBuiltFiles(paths);
  const isCurrent = (path) => site.has(path) && built.has(path) && site.get(path).equals(built.get(path));
  return [...paths].filter((path) => !isCurrent(path)).sort();
}

async function writeSite(site) {
  for (const path of await findOutdated(site)) {
    const file = join(ROOT, path);
    if (!site.has(path)) {
      await rm(file);
      continue;
    }
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, site.get(path));
  }
}

async function main() {
  const site = await buildSite(await readConfig());
  if (!process.argv.includes('--check')) {
    await writeSite(site);
    console.log(`The site has ${site.size} files`);
    return;
  }
  const outdated = await findOutdated(site);
  if (outdated.length === 0) {
    console.log('The site is up to date');
    return;
  }
  console.error(`The site is not up to date. Run node scripts/build.mjs\n${outdated.join('\n')}`);
  process.exitCode = 1;
}

const isRunDirectly = realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isRunDirectly) await main();
