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

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const reporterOutputRoot = resolve(repositoryRoot, 'tests/results/.staging/published-reporter');
const port = Number(process.env.DOCS_PUBLISHED_PLAYWRIGHT_PORT ?? 4336);
const baseURL = `http://127.0.0.1:${port}`;
export default withResponsivePlaywright(
  defineConfig({
    testDir: resolve(repositoryRoot, 'tests'),
    testMatch: '**/*.spec.ts',
    workers: 1,
    reporter: [
      [
        'json',
        { outputFile: resolve(repositoryRoot, 'tests/results/.staging/published-playwright.json') },
      ],
    ],
    outputDir: resolve(repositoryRoot, 'tests/results/.staging/published-playwright-output'),
    projects: [{ name: 'chromium', grep: publishedDocsSmokeTests }],
    use: { baseURL, browserName: 'chromium' },
    webServer: {
      command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory ${resolve(repositoryRoot, 'dist/docs')}`,
      url: `${baseURL}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  }),
  {
    outputDir: resolve(repositoryRoot, 'tests/results/.staging/published-playwright-output'),
    viewportPolicy: 'declared',
    viewportCatalog: {
      mobile: { width: 390, height: 844 },
      md: { width: 768, height: 900 },
      xl: { width: 1280, height: 720 },
    },
    outputRoot: reporterOutputRoot,
    screenshotsDirectory: resolve(repositoryRoot, 'tests/results/.staging/published-screenshots'),
    screenshotOnlySlideshow: true,
  },
);
