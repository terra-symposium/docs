/**
 * bin/source.mjs
 * Connects a PostgreSQL Docs tree and synchronises it safely with local Markdown.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { localFiles, safePath } from './transfer.mjs';
import { withPostgresTree } from './postgres-source.mjs';

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const usage = 'Usage: docs source <connect postgres [--url-env NAME] [--tree NAME]|status|push [--force]|pull [--force]|disconnect>';
const stateFile = '.docs/source-state.json';

/**
 * Computes stable SHA-256 fingerprints for all files in path order.
 *
 * @param files File-path map containing the binary or text content to hash.
 *
 * @returns A safe relative-path map of content hashes.
 */
function fingerprints(files) {
  return Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((p) => {
        safePath(p);
        return [p, createHash('sha256').update(files[p]).digest('hex')];
      }),
  );
}

/**
 * Compares two sets of files by their sorted content fingerprints.
 *
 * @param a First tree snapshot.
 * @param b Second tree snapshot.
 *
 * @returns Whether both snapshots contain the same paths and contents.
 */
function equalFiles(a, b) {
  return JSON.stringify(fingerprints(a)) === JSON.stringify(fingerprints(b));
}

/**
 * Validates that a PostgreSQL tree has been connected with a valid environment-variable name.
 *
 * @param manifest Parsed package manifest.
 *
 * @returns The configured PostgreSQL provider, URL environment key, and tree name.
 */
function configuredSrc(manifest) {
  const src = manifest.docs?.source;
  if (src?.provider !== 'postgres' || !HygieneRegex.REGEX_A_ZA_Z_A_ZA_Z0_9_REGEX().test(src.urlEnv ?? '') || typeof src.tree !== 'string' || !src.tree) {
    throw new Error('Connect a PostgreSQL source first: docs source connect postgres');
  }
  return src;
}

const localStore = {
  /**
   * Loads the last sync fingerprint only when it belongs to the current source.
   *
   * @param root Project directory.
   * @param src Current connected PostgreSQL tree.
   *
   * @returns The persisted fingerprints, or null when no matching state exists.
   */
  async read(root, src) {
    try {
      const state = JSON.parse(await readFile(join(root, stateFile), 'utf8'));
      return state.provider === src.provider && state.urlEnv === src.urlEnv && state.tree === src.tree ? state.files : null;
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw new Error('Invalid Docs sync state; inspect .docs/source-state.json before continuing.', { cause: err });
    }
  },

  /**
   * Atomically writes the current sync fingerprints after successful synchronisation.
   *
   * @param root Project directory.
   * @param src Connected PostgreSQL source identity.
   * @param files Snapshot whose content hashes become the new sync state.
   */
  async write(root, src, files) {
    const tgt = join(root, stateFile);
    await mkdir(dirname(tgt), { recursive: true });
    const staged = `${tgt}.${randomUUID()}.tmp`;
    try {
      await writeFile(staged, `${JSON.stringify({ ...src, files: fingerprints(files) }, null, 2)}\n`);
      await rename(staged, tgt);
    } finally {
      await rm(staged, { force: true });
    }
  },

  /**
   * Replaces the local Docs tree atomically, restoring the prior tree if the final rename fails.
   *
   * @param root Project directory.
   * @param files Remote snapshot to stage locally.
   */
  async replace(root, files) {
    const tgt = join(root, 'docs');
    const staged = join(root, `.docs-stage-${randomUUID()}`);
    const backup = join(root, `.docs-backup-${randomUUID()}`);
    await mkdir(staged);
    let backedUp = false;
    try {
      for (const path of Object.keys(files)) {
        const file = join(staged, safePath(path));
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, files[path]);
      }
      try {
        await rename(tgt, backup);
        backedUp = true;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      try {
        await rename(staged, tgt);
      } catch (error) {
        if (backedUp) await rename(backup, tgt);
        throw error;
      }
      if (backedUp) await rm(backup, { recursive: true, force: true });
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
  },
};

// @terra-test-source docs.tooling.source.postgres-roundtrip
/**
 * Runs the selected source command with conflict checks before replacing either tree.
 *
 * @param args Source subcommand and flags.
 * @param projectRoot Project directory containing package.json.
 * @param opts Optional injectable PostgreSQL adapter and environment used for controlled execution.
 */
export async function sourceDocs(args, projectRoot = process.cwd(), opts = {}) {
  const root = resolve(projectRoot);
  const [action, ...flags] = args;
  const manifestPath = join(root, 'package.json');
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch {
    throw new Error('Run this command from a project with package.json.');
  }
  if (action === 'connect') {
    if (flags[0] !== 'postgres' || manifest.docs?.source) throw new Error(usage);
    const source = { provider: 'postgres', urlEnv: 'DOCS_DATABASE_URL', tree: 'default' };
    for (let i = 1; i < flags.length; i += 1) {
      const flag = flags[i];
      const val = flags[++i];
      if (!val || val.startsWith('--')) throw new Error(usage);
      if (flag === '--url-env') source.urlEnv = val;
      else if (flag === '--tree') source.tree = val;
      else throw new Error(usage);
    }
    if (!HygieneRegex.REGEX_A_ZA_Z_A_ZA_Z0_9_REGEX().test(source.urlEnv) || !source.tree.trim() || source.tree.length > 128) throw new Error(usage);
    await (opts.withPostgresTree ?? withPostgresTree)(source, async () => {}, opts);
    manifest.docs = { ...manifest.docs, source };
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Connected PostgreSQL Docs tree "${source.tree}" using ${source.urlEnv}.`);
    return;
  }
  if (action === 'disconnect' && flags.length === 0) {
    configuredSrc(manifest);
    delete manifest.docs.source;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await rm(join(root, stateFile), { force: true });
    console.log('Disconnected the Docs source. Local files and database content were kept.');
    return;
  }
  if (!['status', 'push', 'pull'].includes(action)) throw new Error(usage);
  const force = flags.length === 1 && flags[0] === '--force';
  if (flags.length && !force) throw new Error(usage);
  const source = configuredSrc(manifest);
  const local = await localFiles(join(root, 'docs'));
  const state = await localStore.read(root, source);
  const run = opts.withPostgresTree ?? withPostgresTree;
  if (action === 'status') {
    await run(
      source,
      async ({ remote }) => {
        console.log(`Local: ${Object.keys(local).length} file(s), ${state && JSON.stringify(fingerprints(local)) === JSON.stringify(state) ? 'unchanged' : 'changed or not yet synced'}.`);
        console.log(`PostgreSQL: ${Object.keys(remote).length} file(s), ${state && JSON.stringify(fingerprints(remote)) === JSON.stringify(state) ? 'unchanged' : 'changed or not yet synced'}.`);
      },
      opts,
    );
    return;
  }
  if (action === 'push') {
    if (!Object.keys(local).length && !force) throw new Error('Local Docs source is empty; use --force to push an empty tree.');
    await run(
      source,
      async ({ remote, replace }) => {
        if (equalFiles(local, remote)) return;
        if (!force && (!state || JSON.stringify(fingerprints(remote)) !== JSON.stringify(state)) && Object.keys(remote).length) {
          throw new Error('PostgreSQL tree changed since the last sync; pull first or use --force.');
        }
        await replace(local);
      },
      opts,
    );
    await localStore.write(root, source, local);
    console.log(`Pushed ${Object.keys(local).length} file(s) to PostgreSQL.`);
    return;
  }
  const remote = await run(source, async ({ remote }) => remote, opts);
  if (!Object.keys(remote).length && !force) throw new Error('PostgreSQL Docs source is empty; use --force to pull an empty tree.');
  if (!equalFiles(local, remote)) {
    if (!force && (!state || JSON.stringify(fingerprints(local)) !== JSON.stringify(state)) && Object.keys(local).length) {
      throw new Error('Local Docs tree changed since the last sync; push first or use --force.');
    }
    if (!equalFiles(local, await localFiles(join(root, 'docs')))) throw new Error('Local Docs tree changed during pull; retry.');
    await localStore.replace(root, remote);
  }
  await localStore.write(root, source, remote);
  console.log(`Pulled ${Object.keys(remote).length} file(s) from PostgreSQL.`);
}
