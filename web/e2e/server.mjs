// Gives dist/publish as GitHub Pages does: the index.html of each folder, the slash that is missing, and 404.html.
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = fileURLToPath(new URL('../dist/publish', import.meta.url));
const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const isFile = async (path) => (await stat(path).catch(() => null))?.isFile() ?? false;

const answer = async (address) => {
  const path = join(SITE, normalize(decodeURIComponent(address.pathname)));
  const file = path.endsWith('/') ? `${path}index.html` : path;
  if (await isFile(file)) return { status: 200, file };
  if (await isFile(`${file}/index.html`)) return { status: 301, to: `${address.pathname}/${address.search}` };
  return { status: 404, file: join(SITE, '404.html') };
};

createServer(async (request, response) => {
  const { status, file, to } = await answer(new URL(request.url, 'http://localhost'));
  if (to) return response.writeHead(status, { location: to }).end();
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  return response.writeHead(status, { 'content-type': type }).end(await readFile(file));
}).listen(Number(process.argv[2]));
