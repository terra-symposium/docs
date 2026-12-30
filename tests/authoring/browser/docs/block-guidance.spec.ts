/**
 * tests/authoring/browser/docs/block-guidance.spec.ts
 * Exercises source-backed guidance, its paired render/code tabs, and authoring groups.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.block-guidance.render
test(
  'block guidance pairs its rendered example with source and expandable authoring notes',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture checks guidance tabs and disclosure controls at desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/block-guidance-harness/');

    const guidance = page.locator('.block-guidance');
    await expect(guidance.getByText('Use this block when readers need a worked example.')).toBeVisible();
    await expect(guidance.getByText('A rendered example.')).toBeVisible();
    await expect(guidance.getByRole('tab', { name: /Rendered/ })).toHaveAttribute('aria-selected', 'true');

    await guidance.getByRole('tab', { name: /Code \(MDX\)/ }).click();
    await expect(guidance.getByText('<Callout type="tip">Example</Callout>')).toBeVisible();

    await guidance.getByRole('button', { name: /Insertion steps/ }).click();
    await expect(guidance.getByText('Open the insert menu.')).toBeVisible();
    await expect(guidance.getByText('Choose the block.')).toBeVisible();
  },
);

// @terra-test-id docs.block-guidance.generic-items
// @terra-test-id docs.block-guidance.render-specialized
test(
  'block guidance renders custom, nodes, embed, quiz, and TypeDoc examples',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture exercises each specialized rendered-example adapter.',
    },
  },
  async ({ page }) => {
    for (const kind of ['custom', 'nodes', 'embed', 'quiz', 'tsdocs']) {
      if (kind === 'embed') {
        await page.route('**/0-consumer/1-authoring/0-tree/**', (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><html><body>Embedded tree fixture</body></html>',
          }),
        );
      }
      await page.goto(`/block-guidance-harness/?kind=${kind}`);
      const guidance = page.locator('.block-guidance');

      if (kind === 'custom') await expect(guidance.getByRole('heading', { name: 'Build status' })).toBeVisible();
      if (kind === 'nodes') await expect(guidance.getByText('Docs receives edit')).toBeVisible();
      if (kind === 'embed') await expect(guidance.locator('iframe[title="Tree"]')).toHaveAttribute('src', '/0-consumer/1-authoring/0-tree/');
      if (kind === 'embed') await expect(page.frameLocator('iframe[title="Tree"]').getByText('Embedded tree fixture')).toBeVisible();
      if (kind === 'quiz') await expect(guidance.getByText('Quiz generation is available when configured by this Docs host.')).toBeVisible();
      if (kind === 'tsdocs') await expect(guidance.getByText('TypeScript: @terra-symposium/docs')).toBeVisible();
    }
  },
);
