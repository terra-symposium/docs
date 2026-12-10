/**
 * tests/authoring/browser/markdown-rendering.spec.ts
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

const [stylingMajor, stylingMinor, stylingPatch] = (JSON.parse(readFileSync(resolve('node_modules/@terra-symposium/styling/package.json'), 'utf8')) as { version: string }).version
  .split('.')
  .map(Number);

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'published code fixture has a language header and copy control',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'Code controls are verified in the desktop Docs layout.' } },
  async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/1-developer/5-verification/2-code/');
    const block = page.locator('.code-block');
    await expect(block).toBeVisible();
    await expect(block.locator('.code-header')).toHaveCSS('display', 'flex');
    await expect(block.locator('.code-header')).toHaveCSS('border-bottom-width', '1px');
    await expect(block.locator('.code-header p')).toHaveText('sh');
    await expect(block.locator('.code-body [role="textbox"]')).toContainText('pnpm list @terra-symposium/docs');
    await block.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(block.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  },
);

test('published MDX nodes fixture renders graph data', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/1-developer/5-verification/5-nodes/');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await page.getByRole('combobox', { name: 'Mode' }).click();
  await page.getByRole('option', { name: 'Edit', exact: true }).click();
  await expect(page.locator('[data-docs-editor-block="Nodes"]')).toBeVisible();
  await expect(page.getByText('Start', { exact: true })).toBeVisible();
  await expect(page.getByText('Finish', { exact: true })).toBeVisible();
});

test('getting started uses one code block style and shows its diagram', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/0-consumer/0-installation/0-getting-started/');
  await expect(page.locator('.react-flow__node')).toHaveCount(7);
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await expect(page.locator('.prose pre.astro-code')).toHaveCount(0);
  await expect(page.locator('.prose [data-docs-code-enhanced="true"]')).toHaveCount(7);
});

test('published MDX fences server-render the Styling code block', { tag: '@viewport:xl' }, async ({ page }) => {
  const response = await page.request.get('/0-consumer/0-installation/0-getting-started/');
  const html = await response.text();
  expect(html).toContain('data-docs-code-hydrate=');
  expect(html).toContain('data-slot="code-block"');
  expect(html).not.toContain('<pre class="astro-code');

  await page.goto('/0-consumer/0-installation/0-getting-started/');
  const blocks = page.locator('[data-docs-body-content] [data-docs-code-hydrate] [data-slot="code-block"]');
  await expect(blocks).toHaveCount(7);
  await expect(page.locator('[data-docs-body-content] pre.astro-code')).toHaveCount(0);
  await expect(blocks.last()).toContainText('pnpm run build');
  await expect(blocks.last().getByRole('button', { name: 'Copy' })).toBeVisible();
});

test('published MDX task lists use the shared read-only checkbox', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/0-consumer/2-audience-profiles/2-developer/');
  const checklist = page.locator('.contains-task-list');
  const checkboxes = checklist.getByRole('checkbox');
  await expect(checkboxes).toHaveCount(5);
  await expect(checklist.locator('input[type="checkbox"]')).toHaveCount(0);
  await expect(checkboxes.first()).toHaveAttribute('aria-disabled', 'true');
  await expect(checkboxes.first()).toHaveAttribute('data-state', 'checked');
});

test('published MDX accordion rows have no gap between triggers', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/0-consumer/2-audience-profiles/2-developer/#patterns');
  const rows = page.locator('[data-docs-body-content] details.docs-accordion-item');
  await expect(rows).toHaveCount(3);
  for (const row of await rows.all()) {
    await expect(row.locator('summary')).toHaveCSS('margin-block-start', '0px');
    await expect(row.locator('summary')).toHaveCSS('margin-block-end', '0px');
  }
  for (let i = 1; i < 3; i += 1) {
    await expect(rows.nth(i)).toHaveCSS('margin-block-start', '0px');
    const gap = await rows.nth(i).evaluate((element) => {
      const previous = element.previousElementSibling;
      if (!previous) return null;
      return element.getBoundingClientRect().top - previous.getBoundingClientRect().bottom;
    });
    expect(gap).toBe(0);
  }
});

test('published MDX setup choices render as tabs, not accordions', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/0-consumer/0-installation/0-getting-started/');
  const groups = page.locator('[data-docs-body-content] [data-docs-static-tabs]');
  await expect(groups).toHaveCount(2);
  const workflow = groups.first();
  const automatic = workflow.getByRole('tab', { name: 'Automatic' });
  const manual = workflow.getByRole('tab', { name: 'Manual' });
  await expect(automatic).toHaveAttribute('aria-selected', 'true');
  await expect(manual).toHaveAttribute('aria-selected', 'false');
  await expect(workflow.locator('details')).toHaveCount(0);
  await manual.click();
  await expect(manual).toHaveAttribute('aria-selected', 'true');
  await expect(workflow.getByRole('tabpanel', { name: 'Manual' })).toBeVisible();
  await expect(workflow.getByRole('tabpanel', { name: 'Automatic' })).toBeHidden();
  await manual.press('ArrowLeft');
  await expect(automatic).toHaveAttribute('aria-selected', 'true');
  const storage = groups.nth(1);
  await expect(storage.getByRole('tab', { name: 'Local' })).toBeVisible();
  await expect(storage.getByRole('tab', { name: 'Remote' })).toBeVisible();
});

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.static-tabs.respond
test(
  'published Markdown tabs respond to input',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Published tab interaction is checked in the desktop Docs layout.',
    },
  } as const,
  async ({ page }) => {
    await page.goto('/1-developer/5-verification/3-controls/');
    await expect(page.locator('[data-docs-shell]')).toHaveAttribute('data-loading', 'false');

    const hostedTab = page.getByRole('tab', { name: 'Hosted', exact: true });
    await expect(hostedTab).toBeVisible();
    await hostedTab.click();
    await expect(hostedTab).toHaveAttribute('aria-selected', 'true');
    await expect(hostedTab).toHaveAttribute('aria-controls', /.+/);
    await expect(page.locator(`[id="${await hostedTab.getAttribute('aria-controls')}"]`)).toBeVisible();
    await hostedTab.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Local', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(hostedTab).toHaveAttribute('aria-selected', 'false');
  },
);

test(
  'the Blocks reference preserves a labeled code sample and title spacing',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The page checks the desktop document title, toolbar, and published code surface.',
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

    const code = page
      .locator('[data-docs-code-block="view"]')
      .filter({ has: page.locator('.code-header p').getByText('json', { exact: true }) })
      .first();
    await expect(code.locator('.code-header')).toContainText('json');
    await expect(code.getByRole('button', { name: 'Copy' })).toBeVisible();
    await expect(code.locator('.cm-line')).not.toHaveCount(0);
    await expect(code.locator('.cm-line').first()).toContainText('{');

    const spacing = await page.evaluate(() => {
      const toolbar = document.querySelector('[data-docs-body] [data-docs-toolbar-frame]');
      const content = document.querySelector('[data-docs-body-content]');
      if (!toolbar || !content) return null;
      return (content.firstElementChild ?? content).getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom;
    });
    expect(spacing).not.toBeNull();
    expect(spacing!).toBeGreaterThanOrEqual(48);

    const mode = page.getByRole('combobox', { name: 'Mode' });
    await mode.focus();
    await expect.poll(() => mode.evaluate((element) => getComputedStyle(element).getPropertyValue('--tw-ring-offset-width'))).toBe('2px');
  },
);

test(
  'the Docs presentation fixture uses the control popover surface in both themes',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'The shared select panel is inspected in light and dark desktop themes.' } },
  async ({ page }) => {
    test.skip(!(stylingMajor! > 0 || stylingMinor! > 1 || (stylingMinor === 1 && stylingPatch! >= 39)), 'Styling 0.1.39 has not been published yet.');
    await page.goto('/0-consumer/1-authoring/2-blocks/');
    await expect(page.locator('[data-docs-shell]')).toHaveAttribute('data-loading', 'false');
    await page.getByRole('combobox', { name: 'Mode' }).click();
    const menu = page.getByRole('listbox');
    await expect(menu).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(menu).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  },
);
