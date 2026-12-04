/**
 * scripts/copy-runtime.mjs
 * Copies runtime modules and built assets into the package output.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { cp, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src', 'lib');
const output = join(root, 'dist', 'lib', 'lib');
const buildDir = process.argv[2];
if (!buildDir) throw new Error('Pass the temporary stylesheet directory to copy-runtime.mjs.');

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Copies runtime `.mjs` modules into the package's nested runtime export directory.
 *
 * @param dir - Source directory whose JavaScript modules should be copied recursively.
 */
async function copyRuntime(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await copyRuntime(path);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.mjs')) continue;
    const dest = join(output, relative(src, path));
    await mkdir(dirname(dest), { recursive: true });
    await cp(path, dest);
  }
}
await copyRuntime(src);
await mkdir(join(root, 'dist', 'lib'), { recursive: true });
for (const name of ['EditorHarness', 'WorkspaceDemo']) {
  for (const ext of ['js', 'js.map', 'd.ts', 'd.ts.map']) {
    await rm(join(root, 'dist', 'lib', 'components', `${name}.${ext}`), { force: true });
  }
}
await cp(
  join(root, 'node_modules', '@terra-symposium', 'styling', 'dist', 'assets', 'fonts'),
  join(root, 'dist', 'lib', 'assets', 'fonts'),
  { recursive: true },
);
await cp(join(root, 'src', 'assets'), join(root, 'dist', 'lib', 'assets'), {
  recursive: true,
});
await cp(join(root, 'node_modules', 'katex', 'dist', 'fonts'), join(root, 'dist', 'lib', 'fonts'), {
  recursive: true,
});
await rename(join(buildDir, 'utilities.css'), join(root, 'dist', 'lib', 'utilities.css'));
await rename(join(buildDir, 'prose.css'), join(root, 'dist', 'lib', 'prose.css'));
await rm(join(root, 'dist', 'lib', 'style.css'), { force: true });
