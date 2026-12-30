/**
 * bin/dev-cache.mjs
 * Clears generated Astro and Vite cache state before starting Docs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { lstat, mkdir, readlink, rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';

/**
 * Clears generated Astro and Vite state before a Docs development server starts.
 *
 * @param root Project root containing caches to clear.
 * @param allowedRoot Maximum permitted root for symlink targets.
 *
 * @return Completion after safely clearing all applicable caches.
 */
export async function clearDocsDevCaches(root, allowedRoot = root) {
  for (const cachePath of ['.astro', 'node_modules/.astro', 'node_modules/.vite', 'node_modules/.cache']) {
    const path = resolve(root, cachePath);
    const entry = await lstat(path).catch((err) => {
      if (err.code === 'ENOENT') return null;
      throw err;
    });
    if (!entry) continue;
    if (!entry.isSymbolicLink()) {
      await rm(path, { recursive: true, force: true });
      continue;
    }
    const tgt = resolve(path, '..', await readlink(path));
    const fromRoot = relative(allowedRoot, tgt);
    if (fromRoot.startsWith('..') || isAbsolute(fromRoot)) throw new Error(`Cache link escapes the Docs root: ${cachePath}`);
    await rm(tgt, { recursive: true, force: true });
    await mkdir(tgt, { recursive: true });
  }
}
