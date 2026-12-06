/**
 * config/playwright.static.config.ts
 * Configures browser tests for static Docs workspace fixtures.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

export default defineConfig({
  testDir: resolve(process.cwd(), 'tests'),
  testMatch: '**/*.spec.ts',
  outputDir: resolve(process.cwd(), 'tests/results/.staging/static-playwright-output'),
  use: {
    baseURL: `http://127.0.0.1:${Number(process.env.DOCS_PLAYWRIGHT_PORT ?? 4335)}`,
    browserName: 'chromium',
  },
  expect: { toHaveScreenshot: { pathTemplate: '{testDir}/{testFileName}-snapshots/{arg}{ext}' } },
});
