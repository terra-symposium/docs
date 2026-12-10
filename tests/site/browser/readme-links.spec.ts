import { expect, test } from '@playwright/test';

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

    const treeLink = page.getByRole('link', { name: 'Tree', exact: true });
    const leafLink = page.getByRole('link', { name: 'Leaf', exact: true });
    await expect(treeLink).toBeVisible();
    await expect(treeLink).toHaveAttribute('href', '/0-consumer/1-authoring/0-tree/');
    await expect(leafLink).toBeVisible();
    await expect(leafLink).toHaveAttribute('href', '/0-consumer/1-authoring/1-leaf/');

    await treeLink.click();
    await expect(page).toHaveURL(/\/0-consumer\/1-authoring\/0-tree\/$/);
    await expect(page.locator('main')).toContainText('Tree');
  },
);
