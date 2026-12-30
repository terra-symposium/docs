/**
 * tests/authoring/browser/docs/block-context.spec.ts
 * Tests the Docs block context menu through its browser interaction boundary.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

const XL_VIEWPORT_TEST = {
  tag: '@viewport:xl',
  annotation: {
    type: 'viewport-reason',
    description: 'Context menus use the canonical desktop editor layout.',
  },
} as const;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.authoring.block-context.collect-actions
test('block actions include child, parent, submenu, and run after close', XL_VIEWPORT_TEST, async ({ page }) => {
  await page.goto('/block-context-harness/');
  const child = page.getByTestId('child-block');
  await child.click({ button: 'right' });

  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Child action' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Parent action' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'More actions' })).toBeVisible();
  await expect(menu.getByRole('separator')).toHaveCount(1);

  await menu.getByRole('menuitem', { name: 'More actions' }).hover();
  await page.getByRole('menuitem', { name: 'Nested action' }).click();
  await expect(page.getByTestId('selected-action')).toHaveText('Nested action');
  await expect(menu).toBeHidden();

  await child.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Child action' }).click();
  await expect(page.getByTestId('selected-action')).toHaveText('Child action');
});

// @terra-test-id docs.authoring.block-context.default-selection
test('blocks without registered actions dispatch their default selection event', XL_VIEWPORT_TEST, async ({ page }) => {
  await page.goto('/block-context-harness/');
  await page.getByTestId('fallback-block').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Select block' }).click();
  await expect(page.getByTestId('block-selection')).toHaveText('Fallback:context-wrapper');
});

// @terra-test-id docs.authoring.block-context.disabled
test('disabled block context leaves child content without a menu wrapper', XL_VIEWPORT_TEST, async ({ page }) => {
  await page.goto('/block-context-harness/?disabled=true');
  const child = page.getByTestId('child-block');
  await expect(child).toContainText('Right-click this block.');
  await child.click({ button: 'right' });
  await expect(page.getByRole('menu')).toHaveCount(0);
});
