/**
 * config/playwright.published.config.ts
 * Configures browser tests for the built Docs site.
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
// Every Playwright worker reloads this config. Keep the web server port stable
// across those loads so workers all target the one server Playwright starts.
const port = Number(process.env.DOCS_PUBLISHED_PLAYWRIGHT_PORT ?? 4337);
const baseURL = `http://127.0.0.1:${port}`;

export default withResponsivePlaywright(
  defineConfig({
    testDir: resolve(repoRoot, 'tests'),
    testMatch: '**/*.spec.ts',
    testIgnore: ['**/cloud-playground/**', '**/actual-hosted/**'],
    workers: 1,
    reporter: [['json', { outputFile: resolve(repoRoot, 'tests/results/.staging/published-playwright.json') }]],
    outputDir: resolve(repoRoot, 'tests/results/.staging/published-playwright-output'),
    projects: [{ name: 'chromium', grep: publishedDocsSmokeTests }],
    use: { baseURL, browserName: 'chromium', ...(process.env.DOCS_PUBLISHED_CHROMIUM_EXECUTABLE ? { launchOptions: { executablePath: process.env.DOCS_PUBLISHED_CHROMIUM_EXECUTABLE } } : {}) },
    webServer: {
      command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory ${resolve(repoRoot, 'dist/docs')}`,
      url: `${baseURL}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  }),
  {
    outputDir: resolve(repoRoot, 'tests/results/.staging/published-playwright-output'),
    viewportPolicy: 'all',
    fullPageScreenshots: false,
    outputRoot: resolve(repoRoot, 'tests/results/.staging/published-reporter'),
    screenshotsDirectory: resolve(repoRoot, 'tests/results/.staging/published-screenshots'),
    screenshotOnlySlideshow: false,
  },
);
