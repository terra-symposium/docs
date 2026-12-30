/**
 * tests/site/browser/404.spec.ts
 * Verifies the published documentation browser experience.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'consumer 404 returns visitors to the first available Docs leaf',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The catalog-selected 404 destination is verified in the desktop Docs layout.',
    },
  },
  async ({ page }) => {
    await page.goto('/404.html');
    const returnLink = page.getByRole('link', { name: /^Return to / });
    await expect(returnLink).toBeVisible();
    expect(await returnLink.getAttribute('href')).toMatch(/^\/.+\/$/);

    await returnLink.click();
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page).not.toHaveURL(/404\.html$/);
  },
);
