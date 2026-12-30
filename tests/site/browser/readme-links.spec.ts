/**
 * tests/site/browser/readme-links.spec.ts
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

// @terra-test-id docs.site.readme.local-links
test(
  'README links to Docs pages render as links to their public routes',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'README-backed home page links are rendered and resolve to site routes.',
    },
  },
  async ({ page }) => {
    await page.goto('/');

    const content = page.locator('[data-docs-body-content]').first();
    const gettingStarted = content.getByRole('link', { name: 'consumer getting started guide', exact: true });
    const applications = content.getByRole('link', { name: 'Applications', exact: true });
    const blocks = content.getByRole('link', { name: 'Blocks guide', exact: true });
    await expect(gettingStarted).toBeVisible();
    await expect(gettingStarted).toHaveAttribute('href', '/0-consumer/0-installation/0-getting-started/');
    await expect(applications).toBeVisible();
    await expect(applications).toHaveAttribute('href', '/1-developer/0-overview/0-overview/');
    await expect(blocks).toBeVisible();
    await expect(blocks).toHaveAttribute('href', '/0-consumer/1-authoring/2-blocks/');

    await gettingStarted.click();
    await expect(page).toHaveURL(/\/0-consumer\/0-installation\/0-getting-started\/$/);
    await expect(page.locator('main')).toContainText('Getting Started');
  },
);
