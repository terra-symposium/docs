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
import type { Page } from '@playwright/test';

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

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.search.keyboard-results
test('published code fixture search opens and returns ranked pages', { tag: '@viewport:xl' }, async ({ page }) => {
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
  await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('Search documentation…') })).toBeVisible();
});

// @terra-test-id docs.site.search.load-failure
test('published code fixture search reports an unavailable index and remains recoverable', { tag: '@viewport:xl' }, async ({ page }) => {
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
});
