/**
 * tests/site/browser/search.spec.ts
 * Verifies the published documentation browser experience.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

// TYPES
import type { Page, TestInfo } from '@playwright/test';

/**
 * Opens the actual responsive navigation drawer if it is not already available.
 *
 * @param page Published Docs browser page.
 */
async function openSidebar(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768 && !(await page.getByRole('dialog', { name: 'Sidebar' }).isVisible())) {
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
  }
  await expect(page.getByRole('combobox', { name: 'Tree' })).toBeVisible();
}

/**
 * Captures the final visible search result/error dialog before dismissal.
 *
 * @param page Actual published Docs browser page.
 * @param info Native reporting metadata.
 */
async function captureSearch(page: Page, info: TestInfo) {
  const dialog = page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.search.keyboard-results
test(
  'published code fixture search opens and returns ranked pages',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'description',
      description: 'Open the real published search, verify the generated index response and ranked Getting Started result, then archive the settled responsive dialog.',
    },
  },
  async ({ page }, info) => {
    await page.goto('/');
    await expect(page.locator('astro-island[component-export="DocsSiteIsland"]')).toBeAttached();
    await page.waitForFunction(() => {
      const hydratedIsland = document.querySelector('astro-island[component-export="DocsSiteIsland"]');
      return hydratedIsland !== null && !hydratedIsland.hasAttribute('ssr');
    });
    await openSidebar(page);
    expect((await Promise.all([page.waitForResponse((res) => res.url().endsWith('/_docs/search-index.json')), page.getByRole('button', { name: 'Search (Cmd+K)' }).click()]))[0].status()).toBe(200);

    const input = page.getByPlaceholder('Search documentation…');
    await expect(input).toBeVisible();
    await expect(page.getByText('Loading search…')).toBeHidden();
    await input.fill('Getting Started');

    const results = page.getByRole('option');
    await expect(results.first()).toBeVisible();
    await expect(results.first()).toContainText('Getting Started');
    await captureSearch(page, info);
  },
);

// @terra-test-id docs.site.search.load-failure
test(
  'published code fixture search reports an unavailable index and remains recoverable',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'description',
      description: 'Simulate only an unavailable generated search index, verify the actual published error and successful reopen, then archive the settled recoverable dialog.',
    },
  },
  async ({ page }, info) => {
    await page.route('**/_docs/search-index.json', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
    await page.goto('/');
    await expect(page.locator('astro-island[component-export="DocsSiteIsland"]')).toBeAttached();
    await page.waitForFunction(() => {
      const hydratedIsland = document.querySelector('astro-island[component-export="DocsSiteIsland"]');
      return hydratedIsland !== null && !hydratedIsland.hasAttribute('ssr');
    });
    await openSidebar(page);
    expect((await Promise.all([page.waitForResponse((res) => res.url().endsWith('/_docs/search-index.json')), page.getByRole('button', { name: 'Search (Cmd+K)' }).click()]))[0].status()).toBe(503);
    await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') })).toBeVisible();
    await expect(page.getByText('Search is unavailable right now.')).toBeVisible();
    await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') })).toBeHidden();
    await openSidebar(page);
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') })).toBeVisible();
    await expect(page.getByText('Search is unavailable right now.')).toBeVisible();
    await captureSearch(page, info);
  },
);
