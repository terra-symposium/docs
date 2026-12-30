/**
 * config/playwright.config.ts
 * Configures browser tests against the local Docs site and test fixtures.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { publishedDocsSmokeTests } from './playwright-selection.mjs';
import { withResponsivePlaywright } from '@terra-symposium/reporting/viewports';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.DOCS_PLAYWRIGHT_PORT ?? 4335);
const baseURL = `http://127.0.0.1:${port}`;
export default withResponsivePlaywright(
  defineConfig({
    testDir: resolve(repoRoot, 'tests'),
    testMatch: '**/*.spec.ts',
    testIgnore: ['**/cloud-playground/**', '**/actual-hosted/**'],
    grepInvert: publishedDocsSmokeTests,
    workers: 1,
    reporter: [['json', { outputFile: resolve(repoRoot, 'tests/results/.staging/local-playwright.json') }]],
    outputDir: resolve(repoRoot, 'tests/results/.staging/local-playwright-output'),
    projects: [{ name: 'chromium' }],
    use: { baseURL, browserName: 'chromium' },
    expect: {
      toHaveScreenshot: {
        pathTemplate: '{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}',
      },
    },
    webServer: {
      command: `node ${resolve(repoRoot, 'tests/scripts/serve-browser.mjs')} ${port}`,
      url: `${baseURL}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  }),
  {
    outputDir: resolve(repoRoot, 'tests/results/.staging/local-playwright-output'),
    viewportPolicy: 'all',
    fullPageScreenshots: false,
    outputRoot: resolve(repoRoot, 'tests/results/.staging/local-reporter'),
    screenshotsDirectory: resolve(repoRoot, 'tests/results/.staging/local-screenshots'),
    screenshotOnlySlideshow: false,
  },
);
