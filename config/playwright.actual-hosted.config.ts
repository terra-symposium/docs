/**
 * config/playwright.actual-hosted.config.ts
 * Runs the packaged hosted Docs CLI and authenticated PostgreSQL using native responsive Reporting.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { withResponsivePlaywright } from '@terra-symposium/reporting/viewports';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const baseURL = 'http://127.0.0.1:4338';

export default withResponsivePlaywright(
  defineConfig({
    testDir: resolve(repoRoot, 'tests/actual-hosted'),
    testMatch: '**/*.spec.ts',
    workers: 1,
    timeout: 60_000,
    reporter: [['json', { outputFile: resolve(repoRoot, 'tests/results/.staging/actual-hosted-playwright.json') }]],
    outputDir: resolve(repoRoot, 'tests/results/.staging/actual-hosted-output'),
    projects: [{ name: 'chromium' }],
    use: { baseURL, browserName: 'chromium', ...(process.env.ACTUAL_HOSTED_CHROMIUM_EXECUTABLE ? { launchOptions: { executablePath: process.env.ACTUAL_HOSTED_CHROMIUM_EXECUTABLE } } : {}) },
    webServer: {
      command: 'node tests/actual-hosted/run.mjs',
      cwd: repoRoot,
      url: `${baseURL}/`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  }),
  {
    outputDir: resolve(repoRoot, 'tests/results/.staging/actual-hosted-output'),
    viewportPolicy: 'all',
    fullPageScreenshots: false,
    outputRoot: resolve(repoRoot, 'tests/results/.staging/actual-hosted-reporter'),
    screenshotsDirectory: resolve(repoRoot, 'tests/results/.staging/actual-hosted-screenshots'),
    screenshotOnlySlideshow: false,
  },
);
