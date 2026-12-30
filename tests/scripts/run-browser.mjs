/**
 * tests/scripts/run-browser.mjs
 * Build Docs targets, execute browser suites, and consolidate their evidence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { spawn, spawnSync } from 'node:child_process';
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
  new Promise((res) => {
    const child = spawn(cmd, args, {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    child.on('error', (err) => {
      process.stderr.write(`${label} failed to start: ${err.message}\n`);
      res(1);
    });
    child.on('exit', (code) => res(code ?? 1));
  });

/**
 * Counts the cases selected by a Playwright config without starting its server.
 *
 * @param cfg Playwright config path.
 *
 * @returns Discovered case count, or `null` when listing failed.
 */
const discoverCount = (cfg) => {
  const result = spawnSync('pnpm', ['exec', 'playwright', 'test', '--config', cfg, '--list', '--reporter=list'], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    process.stderr.write(`${cfg} test discovery failed: ${result.stderr || result.stdout}\n`);
    return null;
  }
  const match = result.stdout.match(/Total:\s+(\d+)\s+tests?/);
  return match ? Number(match[1]) : null;
};
await fs.mkdir(resultsRoot, { recursive: true });
const staging = path.join(resultsRoot, '.staging');
await fs.mkdir(staging, { recursive: true });
const failures = [];
let retainStaging = false;
const buildSteps = [
  ['pnpm', ['run', 'build'], 'Docs TypeScript/build step'],
  ['pnpm', ['exec', 'astro', 'build', '--config', 'config/astro.config.mjs'], 'Docs static site build'],
  [process.execPath, ['bin/docs.mjs', 'build'], 'Published Docs build'],
];
for (const [cmd, args, label] of buildSteps) {
  const code = await run(cmd, args, label);
  if (code !== 0) failures.push(`${label} exited with ${code}.`);
}

if (!failures.length) {
  for (const [cfg, jsonFile, label] of [
    ['config/playwright.config.ts', path.join(staging, 'local-playwright.json'), 'Local browser suite'],
    ['config/playwright.published.config.ts', path.join(staging, 'published-playwright.json'), 'Published browser suite'],
  ]) {
    await fs.rm(jsonFile, { force: true });
    const expectedCount = discoverCount(cfg);
    const code = await run('pnpm', ['exec', 'playwright', 'test', '--config', cfg], label);
    let reportCount = 0;
    try {
      reportCount = await mergePlaywrightJson(jsonFile, root, cfg === 'config/playwright.published.config.ts', { reconcileFiles: true });
    } catch (err) {
      failures.push(`${label} report could not be merged: ${err.message}`);
    }
    process.stdout.write(`${label}: merged ${reportCount}${expectedCount === null ? '' : ` of ${expectedCount} discovered test cases`}.\n`);
    if (reportCount > 0 && expectedCount === reportCount) {
      await fs.rm(path.join(staging, cfg === 'config/playwright.published.config.ts' ? 'published-reporter' : 'local-reporter'), { recursive: true, force: true });
      await fs.rm(path.join(resultsRoot, cfg === 'config/playwright.published.config.ts' ? 'published-playwright-output' : 'playwright-output'), { recursive: true, force: true });
    } else {
      retainStaging = true;
    }
    if (code !== 0) failures.push(`${label} exited with ${code}.`);
    if (reportCount === 0) failures.push(`${label} produced no test cases to merge.`);
    if (expectedCount === null || expectedCount !== reportCount) failures.push(`${label} report inventory did not match discovered tests (${reportCount}/${expectedCount ?? 'unknown'}).`);
  }
}
await pruneDatedReportBundles(resultsRoot);
if (!retainStaging) await fs.rm(staging, { recursive: true, force: true });
else process.stderr.write('Incomplete native report merge; staged evidence retained.\n');
if (failures.length) {
  process.stderr.write(`${failures.join('\n')}\n`);
  process.exitCode = 1;
}
await fs.rm(path.join(resultsRoot, 'run-failures.txt'), { force: true });
process.stdout.write(`Browser evidence is maintained at ${path.join(resultsRoot, 'report.xlsx')} and ${path.join(resultsRoot, 'report.pptx')}.\n`);
