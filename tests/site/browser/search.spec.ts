import { expect, test } from '@playwright/test';

// @terra-test-id docs.site.search.keyboard-results
test(
  'published code fixture search opens and returns ranked pages',
  { tag: '@viewport:xl' },
  async ({ page }) => {
    await page.goto('/');
    const island = page.locator('astro-island[component-export="DocsSiteIsland"]');
    await expect(island).toBeAttached();
    await page.waitForFunction(() => {
      const hydratedIsland = document.querySelector(
        'astro-island[component-export="DocsSiteIsland"]',
      );
      return hydratedIsland !== null && !hydratedIsland.hasAttribute('ssr');
    });
    await expect(page.getByRole('combobox', { name: 'Tree' })).toBeVisible();
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();

    const input = page.getByPlaceholder('Search documentation…');
    await expect(input).toBeVisible();
    await input.fill('testing');

    const results = page.getByRole('option');
    await expect(results.first()).toBeVisible();
    await expect(results.first()).toContainText('Testing');
    await expect(page.getByRole('dialog')).toBeVisible();
  },
);

// @terra-test-id docs.site.search.load-failure
test(
  'published code fixture search reports an unavailable index and remains recoverable',
  { tag: '@viewport:xl' },
  async ({ page }) => {
    await page.route('**/_docs/search-index.json', (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
    );
    await page.goto('/');
    const island = page.locator('astro-island[component-export="DocsSiteIsland"]');
    await expect(island).toBeAttached();
    await page.waitForFunction(() => {
      const hydratedIsland = document.querySelector(
        'astro-island[component-export="DocsSiteIsland"]',
      );
      return hydratedIsland !== null && !hydratedIsland.hasAttribute('ssr');
    });
    await expect(page.getByRole('combobox', { name: 'Tree' })).toBeVisible();
    const failedIndex = page.waitForResponse((response) =>
      response.url().endsWith('/_docs/search-index.json'),
    );
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    expect((await failedIndex).status()).toBe(503);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Search is unavailable right now.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Search is unavailable right now.')).toBeVisible();
  },
);
