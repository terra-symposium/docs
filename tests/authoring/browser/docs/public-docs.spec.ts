/**
 * tests/authoring/browser/docs/public-docs.spec.ts
 * Checks public Docs rendering and the corresponding document editor surface.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';
import { openEditor } from '../../../harnesses/editor-support.js';

// TYPES
import type { Content } from '../../../harnesses/editor-support.js';

const content = [
  {
    _key: 'public-docs-paragraph',
    _type: 'block',
    style: 'normal',
    markDefs: [],
    children: [{ _key: 'public-docs-span', _type: 'span', marks: [], text: 'Public Docs content' }],
  },
] satisfies Content;

const DESKTOP_VIEWPORT = {
  tag: '@viewport:xl',
  annotation: {
    type: 'viewport-reason',
    description: 'The public editor wrapper is verified at its canonical desktop width.',
  },
} as const;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.public-docs.view
test('public Docs wrapper lazy-loads the editor in read-only mode', DESKTOP_VIEWPORT, async ({ page }) => {
  await openEditor(page, content, { publicWrapper: true, readOnly: true });

  const wrapper = page.locator('.docs.public-docs');
  await expect(wrapper).toBeVisible();
  await expect(page.locator('[aria-label="Document viewer"]')).toHaveAttribute('aria-readonly', 'true');
  await expect(wrapper).toContainText('Public Docs content');
});

// @terra-test-id docs.public-docs.change
// @terra-test-id docs.authoring.editor.wrapper.on-change
test('public Docs wrapper forwards controlled editor changes to its caller', DESKTOP_VIEWPORT, async ({ page }) => {
  await openEditor(page, content, { publicWrapper: true });

  await expect(page.locator('.docs.public-docs')).toBeVisible();
  await page.getByRole('textbox', { name: 'Document editor' }).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' updated');
  await expect(page.getByTestId('editor-output')).toContainText('Public Docs content updated');
});
