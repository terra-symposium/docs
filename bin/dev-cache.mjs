import { lstat, mkdir, readlink, rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';

/** Clears generated Astro and Vite state before a Docs dev server starts. */
export async function clearDocsDevCaches(root, allowedRoot = root) {
  for (const cachePath of ['.astro', 'node_modules/.astro', 'node_modules/.vite', 'node_modules/.cache']) {
    const path = resolve(root, cachePath);
    const entry = await lstat(path).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!entry) continue;
    if (!entry.isSymbolicLink()) {
      await rm(path, { recursive: true, force: true });
      continue;
    }
    const target = resolve(path, '..', await readlink(path));
    const fromRoot = relative(allowedRoot, target);
    if (fromRoot.startsWith('..') || isAbsolute(fromRoot)) throw new Error(`Cache link escapes the Docs root: ${cachePath}`);
    await rm(target, { recursive: true, force: true });
    await mkdir(target, { recursive: true });
  }
}
