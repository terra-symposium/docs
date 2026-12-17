import { expect, test } from '@playwright/test';

// @terra-test-id docs.site.static-nodes.overview
test('published Overview diagram renders every node and edge', { tag: '@viewport:xl' }, async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/1-developer/0-overview/0-overview/');

  const diagram = page.locator('[data-docs-editor-block="Nodes"]');
  await expect(diagram).toBeVisible();
  await expect(diagram.locator('.react-flow__node')).toHaveCount(5);
  await expect(diagram.locator('.react-flow__edge')).toHaveCount(4);
  await expect(diagram.getByText('What must readers open?')).toBeVisible();
  await expect(diagram.getByText('DocsWorkspace')).toBeVisible();
  await expect(page.getByText('Diagram loading…')).toHaveCount(0);
  await expect(page.locator('[data-docs-node-error]')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
