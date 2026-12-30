/**
 * tests/scripts/serve-browser.mjs
 * Serves local browser fixtures first, then the built consumer Docs site.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const roots = [path.join(root, 'dist/site'), path.join(root, 'dist/docs')];
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

createServer(async (request, response) => {
  let relative;
  try {
    relative = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname).replace(/^\/+/, '');
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  if (!relative || relative.endsWith('/')) relative = path.join(relative, 'index.html');
  if (relative.split(/[\\/]/).some((segment) => segment === '..')) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  for (const dir of roots) {
    const candidate = path.resolve(dir, relative);
    if (!candidate.startsWith(`${dir}${path.sep}`)) continue;
    try {
      if (!(await stat(candidate)).isFile()) continue;
      // hygiene-ignore single-use -- Read file successfully before writing headers so an I/O failure can still be handled without sending a partial response.
      const body = await readFile(candidate);
      response.writeHead(200, { 'content-type': contentTypes.get(path.extname(candidate)) ?? 'application/octet-stream' });
      response.end(body);
      return;
    } catch (err) {
      if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') throw err;
    }
  }
  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
}).listen(Number(process.argv[2] ?? 4335), '127.0.0.1');
