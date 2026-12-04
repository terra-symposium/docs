/**
 * tests/browser/markdown-rendering.spec.ts
 * Checks Markdown rendering for prose and supported Docs block syntax.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const [stylingMajor, stylingMinor, stylingPatch] = (
  JSON.parse(
    readFileSync(resolve('node_modules/@terra-symposium/styling/package.json'), 'utf8'),
  ) as { version: string }
).version
  .split('.')
  .map(Number);

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'published code fixture has a language header and copy control',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Code controls are verified in the desktop Docs layout.',
    },
  },
  async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/1-developer/2-fixture/1-code/');
    const block = page.locator('.code-block');
    await expect(block).toBeVisible();
    await expect(block.locator('.code-header')).toHaveCSS('display', 'flex');
    await expect(block.locator('.code-header')).toHaveCSS('border-bottom-width', '1px');
    await expect(block.locator('.code-header p')).toHaveText('sh');
    await expect(block.locator('.code-body [role="textbox"]')).toContainText(
      'pnpm list @terra-symposium/docs',
    );
    await block.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(block.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  },
);

test(
  'published MDX nodes fixture renders graph data',
  { tag: '@viewport:xl' },
  async ({ page }) => {
    await page.goto('/1-developer/2-fixture/4-nodes/');
    await expect(page.locator('[data-docs-editor-block="Nodes"]')).toBeVisible();
    await expect(page.getByText('Start', { exact: true })).toBeVisible();
    await expect(page.getByText('Finish', { exact: true })).toBeVisible();
  },
);

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the shared published-control journey as one named browser interaction boundary.
/**
 * Confirms that the published Markdown route mounts interactive shared tabs and accordions.
 *
 * @param page Playwright page configured for the published Docs test site.
 *
 * @returns Completion after the Local/Hosted tab and accordion respond to input.
 */
async function verifyPublishedMarkdownControls({
  page,
}: {
  page: import('@playwright/test').Page;
}): Promise<void> {
  await page.goto('/1-developer/2-fixture/2-controls/');
  await expect(page.locator('[data-docs-shell]')).toHaveAttribute('data-loading', 'false');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);

  const hostedTab = page.getByRole('tab', { name: 'Hosted', exact: true });
  await expect(hostedTab).toBeVisible();
  await hostedTab.click();
  await expect(hostedTab).toHaveAttribute('aria-selected', 'true');
  await expect(
    page
      .getByRole('tabpanel', { name: 'Hosted' })
      .getByText('Save through the host adapter and confirm the reader route.', { exact: false }),
  ).toBeVisible();

  const hostedAccordion = page
    .locator('details')
    .filter({ has: page.locator('summary').filter({ hasText: 'Hosted' }) });
  await hostedAccordion.locator('summary').click();
  await expect(
    hostedAccordion.getByText('Save through the host adapter and confirm the reader route.', {
      exact: false,
    }),
  ).toBeVisible();
}

test(
  'published Markdown uses interactive Styling controls',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Published tab and accordion interaction is checked in the desktop Docs layout.',
    },
  } as const,
  verifyPublishedMarkdownControls,
);

test(
  'the Blocks reference has readable code and tight toolbar spacing',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description:
        'The page checks the desktop document title, toolbar, and published code surface.',
    },
  },
  async ({ page }) => {
    await page.goto('/0-consumer/1-authoring/2-blocks/');
    await expect(page.locator('[data-docs-shell]')).toHaveAttribute('data-loading', 'false');

    const title = page.getByRole('textbox', { name: 'Title' });
    await expect(title).toHaveCSS('font-style', 'normal');
    await expect(title).not.toHaveClass(/font-serif/);

    const siteTitle = page.getByRole('link', { name: 'Docs', exact: true }).first();
    await expect(siteTitle).toHaveCSS('font-style', 'normal');
    await siteTitle.hover();
    await expect(siteTitle).toHaveCSS('font-style', 'italic');

    const spacing = await page.evaluate(() => {
      const toolbar = document.querySelector('[data-docs-body] [data-docs-toolbar-frame]');
      const content = document.querySelector('[data-docs-body-content]');
      if (!toolbar || !content) return null;
      return (
        (content.firstElementChild ?? content).getBoundingClientRect().top -
        toolbar.getBoundingClientRect().bottom
      );
    });
    expect(spacing).not.toBeNull();
    expect(spacing!).toBeGreaterThanOrEqual(0);
    expect(spacing!).toBeLessThanOrEqual(24);

    const code = page.locator('[data-docs-code-block="view"]').first();
    await code.locator('xpath=ancestor::details[1]').locator('summary').click();
    await expect(code.locator('.code-header')).toContainText(/mdx|yaml/);
    await expect(code.getByRole('button', { name: 'Copy' })).toBeVisible();
    await expect(code.locator('.cm-editor')).toBeVisible();
    await expect(code.locator('.cm-line')).not.toHaveCount(0);
    await expect(code.locator('.cm-line').first()).not.toBeEmpty();

    const mode = page.getByRole('combobox', { name: 'Mode' });
    await mode.focus();
    await expect(mode).toBeFocused();
  },
);

test(
  'the Docs presentation fixture uses the control popover surface in both themes',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The shared select panel is inspected in light and dark desktop themes.',
    },
  },
  async ({ page }) => {
    test.skip(
      !(stylingMajor! > 0 || stylingMinor! > 1 || (stylingMinor === 1 && stylingPatch! >= 39)),
      'Styling 0.1.39 has not been published yet.',
    );
    await page.goto('/0-consumer/1-authoring/2-blocks/');
    await expect(page.locator('[data-docs-shell]')).toHaveAttribute('data-loading', 'false');
    await page.getByRole('combobox', { name: 'Mode' }).click();
    const menu = page.getByRole('listbox');
    await expect(menu).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(menu).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  },
);
