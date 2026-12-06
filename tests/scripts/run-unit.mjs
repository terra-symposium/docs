/**
 * tests/scripts/run-unit.mjs
 * Build Docs and Skills, run their Node suites, and update canonical reports.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { mergeJUnitFiles } from './reporting.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const staging = path.join(root, 'tests/results/.staging');
/**
 * Runs one child process and returns its exit code.
 *
 * @param cmd Executable name.
 * @param args Arguments passed to the executable.
 * @param cwd Working directory for the process.
 * @param label Human-readable process label.
 *
 * @return Exit code, or one if process startup fails.
 */
const run = (cmd, args, cwd, label) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, stdio: 'inherit' });
    child.on('error', (err) => {
      process.stderr.write(`${label} failed to start: ${err.message}\n`);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });

await fs.mkdir(staging, { recursive: true });
/**
 * Recursively finds repository-relative test files in a test directory.
 *
 * @param directory Test directory to scan.
 *
 * @return Repository-relative test file paths.
 */
const testFiles = async (directory, cwd) => {
  const files = [];
  const visit = async (current) => {
    for (const entry of await fs.readdir(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (entry.isFile() && /^.+\.test\.mjs$/.test(entry.name)) {
        files.push(path.relative(cwd, absolute));
      }
    }
  };
  await visit(directory);
  return files.sort();
};
const steps = [
  ['pnpm', ['run', 'build'], root, 'Docs build'],
  [
    process.execPath,
    [
      '--test',
      '--import=./tests/harnesses/register-asset-loader.mjs',
      '--test-reporter=spec',
      '--test-reporter-destination=stdout',
      '--test-reporter=junit',
      '--test-reporter-destination=tests/results/.staging/docs.xml',
      ...(await testFiles(path.join(root, 'tests'), root)),
    ],
    root,
    'Docs unit tests',
  ],
  ['pnpm', ['run', 'build'], path.join(root, 'packages/skills'), 'Skills package build'],
  [
    process.execPath,
    [
      '--test',
      '--test-reporter=spec',
      '--test-reporter-destination=../../tests/results/.staging/skills.xml',
      ...(await testFiles(
        path.join(root, 'packages/skills/tests'),
        path.join(root, 'packages/skills'),
      )),
    ],
    path.join(root, 'packages/skills'),
    'Skills package tests',
  ],
];
const failures = [];
for (const [cmd, args, cwd, label] of steps) {
  const code = await run(cmd, args, cwd, label);
  if (code !== 0) failures.push(`${label} exited with ${code}.`);
}

const junitFiles = ['docs.xml', 'skills.xml'].map((name) => path.join(staging, name));
const present = [];
for (const file of junitFiles) {
  try {
    await fs.access(file);
    present.push(file);
  } catch {
    failures.push(`Missing test result: ${path.relative(root, file)}.`);
  }
}
if (present.length) await mergeJUnitFiles(present, root, failures, { reconcileFiles: true });
await fs.rm(staging, { recursive: true, force: true });
if (failures.length) process.exitCode = 1;
process.stdout.write(`Updated canonical test evidence from ${present.length} unit result files.\n`);
