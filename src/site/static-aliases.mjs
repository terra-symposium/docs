/**
 * src/site/static-aliases.mjs
 * Adds compatibility URLs to static output without creating catalog entries.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { lstatSync, realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';

const pagePath = /^\/(?:[a-z0-9][a-z0-9_-]*\/)+$/;

/**
 * Inspect only the validated path components under the resolved build root.
 * A missing source suffix can be created. Targets must already be ordinary pages.
 *
 * @param root Physical Astro output directory.
 * @param route Validated local page path.
 * @param tgt Whether this route must exist as a canonical page.
 */
function checkPagePath(root, route, tgt) {
  let folder = root;
  for (const segment of route.slice(1, -1).split('/')) {
    folder = join(folder, segment);
    const entry = lstatSync(folder, { throwIfNoEntry: false });
    if (!entry && !tgt) return;
    if (!entry?.isDirectory()) throw new Error('Expected a real Docs directory: ' + folder);
  }
  const index = lstatSync(join(folder, 'index.html'), { throwIfNoEntry: false });
  if (tgt && !index?.isFile()) throw new Error('Missing regular Docs page: ' + route);
  if (!tgt && index) throw new Error('Occupied Docs alias: ' + route);
}

/**
 * Emit only local, one-hop aliases after Astro has written pages and public files.
 *
 * @param aliases Consumer docs.staticAliases pairs, relative to the site base.
 *
 * @returns Astro integration for directory-format builds.
 */
export function staticAliases(aliases = []) {
  return {
    name: 'docs-static-aliases',
    hooks: {
      'astro:build:done': async ({ dir, pages }) => {
        if (!Array.isArray(aliases)) throw new Error('docs.staticAliases must be an array of [from, to] pairs.');
        if (!aliases.length) return;
        const root = realpathSync(dir);
        const canonical = new Set(pages.map(({ pathname }) => '/' + pathname));
        const pending = new Map();
        for (const pair of aliases) {
          if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((path) => typeof path === 'string' && pagePath.test(path)))
            throw new Error('Expected two local Docs paths with leading and trailing slashes.');
          const [from, to] = pair;
          if ([from, to].some((route) => route === '/404/' || route === '/500/')) throw new Error('Reserved Docs route in static alias.');
          if (pending.has(from) || canonical.has(from)) throw new Error('Duplicate or occupied Docs alias: ' + from);
          if (!canonical.has(to)) throw new Error('Missing canonical Docs page: ' + to);
          checkPagePath(root, from, false);
          checkPagePath(root, to, true);
          pending.set(from, { folder: join(root, from.slice(1)), href: posix.relative(from, to) + '/' });
        }
        for (const { folder, href } of pending.values()) {
          await mkdir(folder, { recursive: true });
          await writeFile(
            join(folder, 'index.html'),
            `<!doctype html><html lang="en"><meta charset="utf-8"><title>Page moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${href}"><a href="${href}">Continue to the new page</a><script>location.replace(document.querySelector('a').href + location.search + location.hash)</script></html>`,
            { flag: 'wx' },
          );
        }
      },
    },
  };
}
