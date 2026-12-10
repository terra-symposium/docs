/**
 * Transfer a Docs tree between local files and a host-provided remote store.
 * The host adapter owns authentication and the remote storage transaction.
 */

import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const usage = 'Usage: docs transfer <to-remote|from-remote> --adapter <module> [--dry-run]';

// @terra-test-source docs.tooling.transfer.unsafe-path
export function safePath(path) {
  if (typeof path !== 'string' || !path || isAbsolute(path) || path.includes('\\')) throw new Error(`Invalid Docs path: ${String(path)}`);
  const parts = path.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || part === '__proto__')) throw new Error(`Invalid Docs path: ${path}`);
  return parts.join(sep);
}

// @terra-test-source docs.tooling.transfer.remote-roundtrip
export async function localFiles(root) {
  const files = Object.create(null);
  try {
    if ((await lstat(root)).isSymbolicLink()) throw new Error('Docs transfer does not follow a symlinked docs/ directory.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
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
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return files;
}

async function localDestinationEmpty(path) {
  try {
    const kind = await lstat(path);
    return kind.isDirectory() && (await readdir(path)).length === 0;
  } catch (error) {
    if (error.code === 'ENOENT') return true;
    throw error;
  }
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
  const module = await import(pathToFileURL(resolve(projectRoot, adapterPath)).href);
  const adapter = module.default;
  if (typeof adapter?.readAll !== 'function' || typeof adapter?.writeAll !== 'function') {
    throw new Error('Transfer adapter must export default { readAll, writeAll }.');
  }

  const docsPath = resolve(projectRoot, 'docs');
  const local = direction === 'to-remote' ? await localFiles(docsPath) : null;
  const remote = await adapter.readAll();
  if (!remote || typeof remote !== 'object' || Array.isArray(remote)) throw new Error('Remote transfer adapter must return a path-to-content object.');
  const source = direction === 'to-remote' ? local : remote;
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('Transfer source must be a path-to-content object.');
  const paths = Object.keys(source);
  if (!paths.length) throw new Error('Transfer source has no documents.');
  for (const path of paths) {
    safePath(path);
    if (!(typeof source[path] === 'string' || source[path] instanceof Uint8Array)) throw new Error(`Invalid content for ${path}`);
  }
  if (direction === 'to-remote' && Object.keys(remote).length) throw new Error('Remote Docs destination is not empty.');
  if (direction === 'from-remote' && !(await localDestinationEmpty(docsPath))) throw new Error(`Local Docs destination is not empty: ${docsPath}`);
  if (dryRun) {
    console.log(`Would transfer ${paths.length} file(s) ${direction === 'to-remote' ? 'to' : 'from'} the remote Docs source.`);
    return;
  }

  if (direction === 'to-remote') {
    await adapter.writeAll(source);
  } else {
    const staged = await mkdtemp(join(projectRoot, '.docs-transfer-'));
    try {
      for (const path of paths) {
        const target = join(staged, safePath(path));
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, source[path]);
      }
      try {
        await rmdir(docsPath);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await rename(staged, docsPath);
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
  }
  console.log(`Transferred ${paths.length} file(s) ${direction === 'to-remote' ? 'to' : 'from'} the remote Docs source.`);
}
