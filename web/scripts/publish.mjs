// Joins in dist/publish everything that GitHub Pages gives, and stops if something is missing, is too heavy or is not where
// it should be. It runs after the build: npm run build && npm run publish:folder
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMovedPages } from './moved.mjs';
import {
  joinSite,
  listBlockedScripts,
  listBroken,
  listHeavy,
  listLeaks,
  listWrongCvs,
  weigh,
} from './publish-folder.mjs';

const inside = (path) => fileURLToPath(new URL(path, import.meta.url));
const BUILT = inside('../dist/web/browser');
const COPIED = inside('../public');
const PUBLISHED = inside('../dist/publish');
/** The files of the site of before, which leave the repository in a story of their own. */
const BEFORE = inside('../../assets');
const APPROVED_CV = inside('../public/assets/cv/jose-luis-duarte-cv.pdf');

async function readFolder(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => join(entry.parentPath, entry.name));
  return new Map(await Promise.all(paths.map(async (path) => [relative(folder, path), await readFile(path)])));
}

async function readBefore() {
  try {
    return await readFolder(BEFORE);
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    throw error;
  }
}

async function writeSite(site) {
  await rm(PUBLISHED, { recursive: true, force: true });
  for (const [path, file] of site) {
    const target = join(PUBLISHED, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file);
  }
}

const site = joinSite({
  built: await readFolder(BUILT),
  copied: new Set((await readFolder(COPIED)).keys()),
  moved: await buildMovedPages(),
  before: await readBefore(),
});
const weights = weigh(site);
const wrong = [
  ...listBroken(site),
  ...listLeaks(site),
  ...listBlockedScripts(site),
  ...listWrongCvs(site, await readFile(APPROVED_CV)),
  ...listHeavy(weights),
];
if (wrong.length > 0) {
  process.stderr.write(`The site is not ready to be published:\n${wrong.map((line) => `- ${line}`).join('\n')}\n`);
  process.exit(1);
}
await writeSite(site);
const lines = Object.entries(weights).map(([name, bytes]) => `${name}: ${Math.round(bytes / 1000)} kB`);
process.stdout.write(`${site.size} files in dist/publish. ${lines.join(', ')}\n`);
