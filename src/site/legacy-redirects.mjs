/**
 * src/site/legacy-redirects.mjs
 * Resolves the package's legacy routes only against actual authored local pages.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// COMPONENTS
import * as HygieneRegex from '../lib/regex.mjs';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// @terra-test-source docs.site.legacy-redirects.canonical
/**
 * Collects the canonical local routes available to legacy alias destinations.
 *
 * @param {string} root - Consumer documentation project root.
 *
 * @returns {Set<string>} Existing canonical routes (without trailing slash except the root).
 */
export function canonicalDocsRoutes(root) {
  const docs = join(root, 'docs');
  const paths = [];
  if (existsSync(docs)) {
    for (const entry of readdirSync(docs, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !HygieneRegex.REGEX_MDX_I_REGEX().test(entry.name)) continue;
      const path = join(entry.parentPath, entry.name)
        .slice(docs.length + 1)
        .replaceAll('\\', '/');
      if (
        !path.split('/').some(
          // @terra-test-source docs.site.legacy-redirects.hidden-segment
          (part) => part.startsWith('.'),
        )
      )
        paths.push(path);
    }
  }
  return new Set([
    '/',
    '/quiz-demo',
    ...paths
      .filter(
        // @terra-test-source docs.site.legacy-redirects.filter-skill
        (path) =>
          !path.toLowerCase().endsWith('/skill.md') ||
          !paths.some(
            // @terra-test-source docs.site.legacy-redirects.find-index
            (candidate) => candidate === path.slice(0, -8) + 'index.md' || candidate === path.slice(0, -8) + 'index.mdx',
          ),
      )
      .map(
        // @terra-test-source docs.site.legacy-redirects.route-name
        (path) => '/' + path.replace(HygieneRegex.REGEX_MDX_I_REGEX(), '').replace(/(?:^|\/)(?:index|SKILL)$/i, ''),
      )
      .filter(
        // @terra-test-source docs.site.legacy-redirects.filter-404
        (path) => path !== '/404',
      ),
  ]);
}

// @terra-test-source docs.site.legacy-redirects.flatten
/**
 * Flattens resolvable legacy local aliases onto canonical routes and applies the deployment base.
 *
 * @param {Array<[string,string]>} aliases - Package-owned legacy source and destination paths.
 * @param {Set<string>} canonical - Actual local canonical routes in this consumer.
 * @param {string} base - Native Astro deployment base.
 *
 * @returns {Record<string,string>} Single-hop local redirects; unavailable or occupied aliases are omitted.
 */
export function legacyRedirects(aliases, canonical, base) {
  // @terra-test-source docs.site.legacy-redirects.route-key
  const key = (path) => `/${path.replace(HygieneRegex.REGEX_G_REGEX_35(), '')}`;
  const pending = new Map(
    aliases.map(
      // @terra-test-source docs.site.legacy-redirects.alias-pair
      ([from, to]) => [key(from), to],
    ),
  );
  const prefix = base === '/' ? '' : key(base);
  const redirects = {};
  for (const [from, initial] of pending) {
    if (canonical.has(from)) continue;
    let tgt = initial;
    let suffix = '';
    const seen = new Set([from]);
    for (;;) {
      const match = /^(\/(?!\/)[^?#]*)([?#].*)?$/.exec(tgt);
      if (!match) break;
      const route = key(match[1]);
      suffix ||= match[2] ?? '';
      if (canonical.has(route)) {
        redirects[from] = `${prefix}${route === '/' ? '/' : `${route}/`}${suffix}`;
        break;
      }
      if (seen.has(route) || !pending.has(route)) break;
      seen.add(route);
      tgt = pending.get(route);
    }
  }
  return redirects;
}
