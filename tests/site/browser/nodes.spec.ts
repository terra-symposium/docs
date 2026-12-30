/**
 * tests/site/browser/nodes.spec.ts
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

// @terra-test-id docs.site.static-nodes.overview
// @terra-test-id docs.site.nodes.render
test('published Overview diagram renders every node and edge', { tag: '@viewport:xl' }, async ({ page }) => {
  const pageErrs: string[] = [];
  page.on('pageerror', (err) => pageErrs.push(err.message));
  await page.goto('/1-developer/0-overview/0-overview/');

  const diagram = page.locator('[data-docs-editor-block="Nodes"]');
  await expect(diagram).toBeVisible();
  await expect(diagram.locator('.react-flow__node')).toHaveCount(5);
  await expect(diagram.locator('.react-flow__edge')).toHaveCount(4);
  await expect(diagram.getByText('What must readers open?')).toBeVisible();
  await expect(diagram.getByText('DocsWorkspace')).toBeVisible();
  await expect(page.getByText('Diagram loading…')).toHaveCount(0);
  await expect(page.locator('[data-docs-node-error]')).toHaveCount(0);
  expect(pageErrs).toEqual([]);
});
