/**
 * tests/scripts/run-browser.mjs
 * Build Docs targets, execute browser suites, and consolidate their evidence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { mergePlaywrightJson, pruneDatedReportBundles } from './reporting.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const resultsRoot = path.join(root, 'tests/results');
/**
 * Runs one child process and returns its exit code.
 *
 * @param cmd Executable name.
 * @param args Arguments passed to the executable.
 * @param label Human-readable process label.
 *
 * @return Exit code, or one if process startup fails.
 */
const run = (cmd, args, label) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: root, stdio: 'inherit' });
    child.on('error', (err) => {
      process.stderr.write(`${label} failed to start: ${err.message}\n`);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });
await fs.mkdir(resultsRoot, { recursive: true });
const staging = path.join(resultsRoot, '.staging');
await fs.mkdir(staging, { recursive: true });
const failures = [];
const buildSteps = [
  ['pnpm', ['run', 'build'], 'Docs TypeScript/build step'],
  [
    'pnpm',
    ['exec', 'astro', 'build', '--config', 'config/astro.config.mjs'],
    'Docs static site build',
  ],
  [process.execPath, ['bin/docs.mjs', 'build'], 'Published Docs build'],
];
for (const [cmd, args, label] of buildSteps) {
  const code = await run(cmd, args, label);
  if (code !== 0) failures.push(`${label} exited with ${code}.`);
}

if (!failures.length) {
  for (const [config, jsonFile, label] of [
    [
      'config/playwright.config.ts',
      path.join(staging, 'local-playwright.json'),
      'Local browser suite',
    ],
    [
      'config/playwright.published.config.ts',
      path.join(staging, 'published-playwright.json'),
      'Published browser suite',
    ],
  ]) {
    const code = await run('pnpm', ['exec', 'playwright', 'test', '--config', config], label);
    let reportCount = 0;
    try {
      reportCount = await mergePlaywrightJson(
        jsonFile,
        root,
        config === 'config/playwright.published.config.ts',
        { reconcileFiles: true },
      );
    } catch (err) {
      failures.push(`${label} report could not be merged: ${err.message}`);
    }
    const reporterOutput = path.join(
      staging,
      config === 'config/playwright.published.config.ts' ? 'published-reporter' : 'local-reporter',
    );
    await fs.rm(reporterOutput, { recursive: true, force: true });
    if (reportCount > 0) {
      const legacyOutput =
        config === 'config/playwright.published.config.ts'
          ? 'published-playwright-output'
          : 'playwright-output';
      await fs.rm(path.join(resultsRoot, legacyOutput), { recursive: true, force: true });
    }
    if (code !== 0) failures.push(`${label} exited with ${code}.`);
    if (reportCount === 0) failures.push(`${label} produced no test cases to merge.`);
  }
}
await pruneDatedReportBundles(resultsRoot);
await fs.rm(staging, { recursive: true, force: true });
if (failures.length) {
  await fs.writeFile(path.join(resultsRoot, 'run-failures.txt'), `${failures.join('\n')}\n`);
  process.exitCode = 1;
} else {
  await fs.rm(path.join(resultsRoot, 'run-failures.txt'), { force: true });
}
process.stdout.write(
  `Browser evidence is maintained at ${path.join(resultsRoot, 'report.xlsx')} and ${path.join(resultsRoot, 'report.pptx')}.\n`,
);
