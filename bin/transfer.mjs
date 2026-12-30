/**
 * bin/transfer.mjs
 * Transfer a Docs tree between local files and a host-provided remote store.
 * The host adapter owns authentication and the remote storage transaction.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const usage = 'Usage: docs transfer <to-remote|from-remote> --adapter <module> [--dry-run]';

// @terra-test-source docs.tooling.transfer.unsafe-path
/**
 * Converts a safe portable relative Docs path to the platform separator.
 *
 * @param path Candidate path from the local or remote tree.
 *
 * @return A validated relative path without traversal components.
 */
export function safePath(path) {
  if (typeof path !== 'string' || !path || isAbsolute(path) || path.includes('\\')) throw new Error(`Invalid Docs path: ${String(path)}`);
  const parts = path.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || part === '__proto__')) throw new Error(`Invalid Docs path: ${path}`);
  return parts.join(sep);
}

// @terra-test-source docs.tooling.transfer.remote-roundtrip
/**
 * Reads the local tree without following symlinks.
 *
 * @param root Root directory to scan.
 *
 * @return A relative-path map of file bytes.
 */
export async function localFiles(root) {
  const files = Object.create(null);
  try {
    if ((await lstat(root)).isSymbolicLink()) throw new Error('Docs transfer does not follow a symlinked docs/ directory.');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return files;
  }
  async function visit(folder, prefix = '') {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) throw new Error(`Docs transfer does not follow symlinks: ${path}`);
      if (entry.isDirectory()) await visit(join(folder, entry.name), path);
      else if (entry.isFile()) files[path] = await readFile(join(folder, entry.name));
    }
  }
  try {
    await visit(root);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return files;
}

/**
 * Transfer an initial tree through a host module exporting readAll and writeAll.
 * The remote writeAll implementation must reject an existing tree atomically.
 *
 * @param {string[]} args - Transfer direction and adapter module.
 * @param {string} projectRoot - Project whose docs/ tree is being transferred.
 */
export async function transferDocs(args, projectRoot = process.cwd()) {
  const [direction, ...flags] = args;
  if (!['to-remote', 'from-remote'].includes(direction)) throw new Error(usage);
  let adapterPath;
  let dryRun = false;
  for (let i = 0; i < flags.length; i++) {
    const flag = flags[i];
    if (flag === '--dry-run') dryRun = true;
    else if (flag === '--adapter' && flags[i + 1] && !flags[i + 1].startsWith('--')) adapterPath = flags[++i];
    else throw new Error(usage);
  }
  if (!adapterPath) throw new Error(usage);
  const { default: adapter } = await import(pathToFileURL(resolve(projectRoot, adapterPath)).href);
  if (typeof adapter?.readAll !== 'function' || typeof adapter?.writeAll !== 'function') {
    throw new Error('Transfer adapter must export default { readAll, writeAll }.');
  }

  const docsPath = resolve(projectRoot, 'docs');
  // hygiene-ignore single-use -- Snapshot the local source before asynchronously reading the destination, retaining the original transfer ordering.
  const local = direction === 'to-remote' ? await localFiles(docsPath) : null;
  const remote = await adapter.readAll();
  if (!remote || typeof remote !== 'object' || Array.isArray(remote)) throw new Error('Remote transfer adapter must return a path-to-content object.');
  const src = direction === 'to-remote' ? local : remote;
  if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('Transfer source must be a path-to-content object.');
  const paths = Object.keys(src);
  if (!paths.length) throw new Error('Transfer source has no documents.');
  for (const path of paths) {
    safePath(path);
    if (!(typeof src[path] === 'string' || src[path] instanceof Uint8Array)) throw new Error(`Invalid content for ${path}`);
  }
  if (direction === 'to-remote' && Object.keys(remote).length) throw new Error('Remote Docs destination is not empty.');
  if (direction === 'from-remote') {
    // Refuse to replace a symlink, file, or nonempty local directory; absence is safe.
    try {
      if (!(await lstat(docsPath)).isDirectory() || (await readdir(docsPath)).length !== 0) throw new Error(`Local Docs destination is not empty: ${docsPath}`);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  if (dryRun) {
    console.log(`Would transfer ${paths.length} file(s) ${direction === 'to-remote' ? 'to' : 'from'} the remote Docs source.`);
    return;
  }

  if (direction === 'to-remote') {
    await adapter.writeAll(src);
  } else {
    const staged = await mkdtemp(join(projectRoot, '.docs-transfer-'));
    try {
      for (const path of paths) {
        const tgt = join(staged, safePath(path));
        await mkdir(dirname(tgt), { recursive: true });
        await writeFile(tgt, src[path]);
      }
      try {
        await rmdir(docsPath);
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
      await rename(staged, docsPath);
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
  }
  console.log(`Transferred ${paths.length} file(s) ${direction === 'to-remote' ? 'to' : 'from'} the remote Docs source.`);
}
