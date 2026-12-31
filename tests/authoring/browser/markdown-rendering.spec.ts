/**
 * tests/authoring/browser/markdown-rendering.spec.ts
 * Checks public Markdown layout, spacing, and rich content in actual browser rendering.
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

// @terra-test-id docs.site.mdx.non-string-fallback
// @terra-test-id docs.site.mdx.nodes-invalid
// @terra-test-id docs.site.mdx.docs-block-invalid
// @terra-test-id docs.site.mdx.math
// @terra-test-id docs.site.mdx.unsupported-components
test('test MDX property fixture safely falls back for non-string callout and accordion props', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/mdx-props-harness/');
  const callout = page.locator('[data-docs-aside="note"]');
  await expect(callout).toBeVisible();
  await expect(callout.locator('strong[data-docs-callout-title]')).toHaveText('Note');
  await expect(callout.getByRole('heading')).toHaveCount(0);
  await expect(callout.locator('.flow.copy')).toHaveText('Fallback body');
  const accordion = page.locator('details.docs-accordion-item');
  await expect(accordion.locator('summary')).toContainText('Details');
  await accordion.locator('summary').click();
  await expect(accordion.getByText('Accordion body', { exact: true })).toBeVisible();
  await expect(page.locator('[data-docs-node-error]')).toHaveText('Diagram data is invalid: nodes must be a JSON array.');
  await expect(page.getByText('Invalid Docs block data.', { exact: true })).toBeVisible();
  await expect(page.locator('.math .katex')).toBeVisible();
  await expect(page.getByText('<Form />', { exact: true })).toBeVisible();
  await expect(page.getByText('<Emails />', { exact: true })).toBeVisible();
});

test(
  'code block reference renders a language header and copy control',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'Code controls are verified in the desktop Docs layout.' } },
  async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/1-developer/1-components/2-blocks/02-code/');
    const demo = page.locator('[data-docs-block-demo="code"]');
    const block = demo.locator('[data-slot="code-block"]');
    await expect(block).toBeVisible();
    await expect(block.locator('[data-slot="code-block-header"]')).toHaveCSS('display', 'flex');
    await expect(block.locator('[data-slot="code-block-header"]')).toHaveCSS('border-bottom-width', '1px');
    await expect(block.locator('[data-slot="code-block-title"]')).toHaveText('mdx');
    await expect(demo.getByText('onChange', { exact: true })).toBeVisible();
    await block.getByRole('button', { name: 'Copy code', exact: true }).click();
    await expect(block.getByRole('button', { name: 'Copied code', exact: true })).toBeVisible();
  },
);

test('nodes reference renders its graph data', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/1-developer/1-components/2-blocks/12-nodes/');
  const demo = page.locator('[data-docs-block-demo="nodes"]');
  await expect(demo.locator('.react-flow__node')).toHaveCount(3);
  await expect(demo.locator('.react-flow__node').filter({ hasText: 'Author writes' })).toBeVisible();
  await expect(demo.locator('.react-flow__node').filter({ hasText: 'Docs renders' })).toBeVisible();
  await expect(demo.locator('.react-flow__node').filter({ hasText: 'Reader sees result' })).toBeVisible();
  await expect(demo.locator('.react-flow__edge')).toHaveCount(2);
});

test('accordion reference opens its rendered details', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/1-developer/1-components/2-blocks/00-accordions/');
  const items = page.locator('[data-docs-block-demo="accordions"]').locator('.docs-accordion-item');
  await expect(items).toHaveCount(2);
  const hosted = items.nth(1);
  await hosted.getByRole('button', { name: 'Hosted', exact: true }).click();
  await expect(hosted).toHaveAttribute('data-state', 'open');
  await expect(hosted).toContainText('Save through the host adapter and confirm the reader route.');
});

// @terra-test-id docs.site.mdx.callout
test('prose rhythm and callout hues carry through accordions', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/1-developer/1-components/2-blocks/20-prose-inheritance/');
  const accordion = page.locator('details.docs-accordion-item').filter({ hasText: 'Inside an accordion' });
  await accordion.locator('summary').click();

  const outsideCopy = page.locator('[data-prose-copy="outside"]');
  const insideCopy = page.locator('[data-prose-copy="inside"]');
  const proseMargin = (page.viewportSize()?.width ?? 0) >= 1536 ? '20px' : '17.5px';
  await expect(outsideCopy).toHaveCSS('margin-block-start', proseMargin);
  await expect(insideCopy).toHaveCSS('margin-block-start', proseMargin);
  await expect(insideCopy).toHaveCSS('font-size', await outsideCopy.evaluate((element) => getComputedStyle(element).fontSize));

  const insideCallout = accordion.locator('[data-docs-aside]').filter({ hasText: 'Inside callout' });
  await expect(page.locator('[data-docs-aside]').filter({ hasText: 'Outside callout' })).toHaveCSS('margin-block-end', '24px');
  await expect(insideCallout).toHaveCSS('margin-block-end', '24px');
  await expect(insideCallout).toHaveCSS('min-height', '0px');
  const insideTitle = insideCallout.locator('strong[data-docs-callout-title]');
  await expect(insideCallout.getByRole('heading')).toHaveCount(0);
  const lightCalloutColor = await insideCallout.evaluate((element) => getComputedStyle(element).color);
  await expect(insideTitle).toHaveCSS('color', lightCalloutColor);
  await expect(insideTitle).toHaveCSS('line-height', '20px');
  const titleBox = await insideTitle.boundingBox();
  const bodyBox = await insideCallout.locator('.flow.copy').boundingBox();
  expect(titleBox).not.toBeNull();
  expect(bodyBox).not.toBeNull();
  expect(bodyBox!.y).toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height + 8);
  await expect(insideCallout.locator('.flow.copy').locator(':scope > :last-child')).toHaveCSS('margin-block-end', '0px');
  const hueCases = [
    { callout: insideCallout, hue: '145' },
    { callout: accordion.locator('[data-docs-aside="caution"]'), hue: '55' },
    { callout: accordion.locator('[data-docs-aside="danger"]'), hue: '350' },
  ];
  const readPaletteColor = (element: import('@playwright/test').Locator, step: number) =>
    element.evaluate((node, tokenStep) => {
      const probe = document.createElement('span');
      probe.style.color = `rgb(var(--primary-${tokenStep}))`;
      node.append(probe);
      // hygiene-ignore single-use -- Read the computed style while the probe is still connected, before removing it.
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }, step);
  for (const { callout, hue } of hueCases) {
    await expect(callout).toHaveAttribute('data-callout-hue', hue);
    await expect(callout).toHaveAttribute('style', /--calloutPrimaryLight1/);
    const codeBlock = callout.locator('[data-slot="code-block"]');
    await expect(codeBlock).toBeVisible();
    await expect(codeBlock).toHaveCSS('background-color', await readPaletteColor(callout, 2));
    await expect(codeBlock).toHaveCSS('border-top-color', await readPaletteColor(callout, 6));
    await expect(codeBlock).toHaveCSS('color', await readPaletteColor(callout, 12));
  }
  await page.locator('html').evaluate((element) => element.classList.add('dark'));
  const darkCalloutColor = await insideCallout.evaluate((element) => getComputedStyle(element).color);
  await expect(insideTitle).toHaveCSS('color', darkCalloutColor);
  expect(darkCalloutColor).not.toBe(lightCalloutColor);
  for (const { callout } of hueCases) {
    const codeBlock = callout.locator('[data-slot="code-block"]');
    await expect(codeBlock).toHaveCSS('background-color', await readPaletteColor(callout, 2));
    await expect(codeBlock).toHaveCSS('border-top-color', await readPaletteColor(callout, 6));
    await expect(codeBlock).toHaveCSS('color', await readPaletteColor(callout, 12));
  }

  await expect(page.locator('table').filter({ hasText: 'Outside' })).toHaveCSS('margin-block-start', '24px');
  await expect(accordion.locator('table').filter({ hasText: 'Inside' })).toHaveCSS('margin-block-start', '24px');

  await expect(page.locator('[data-prose-copy="opt-out"]')).toHaveCSS('margin-block-start', '0px');
});

test('getting started uses the shared code block style', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/0-consumer/0-installation/0-getting-started/');
  await expect(page.locator('.prose pre.astro-code')).toHaveCount(0);
  await expect(page.locator('.prose [data-docs-code-enhanced="true"]')).toHaveCount(6);
});

// @terra-test-id docs.site.mdx.code-render
test('published MDX fences server-render the Styling code block', { tag: '@viewport:xl' }, async ({ page }) => {
  const html = await (await page.request.get('/0-consumer/0-installation/0-getting-started/')).text();
  expect(html).toContain('data-docs-code-hydrate=');
  expect(html).toContain('data-slot="code-block"');
  expect(html).not.toContain('<pre class="astro-code');

  await page.goto('/0-consumer/0-installation/0-getting-started/');
  const blocks = page.locator('[data-docs-body-content] [data-docs-code-hydrate] [data-slot="code-block"]');
  await expect(blocks).toHaveCount(6);
  await expect(page.locator('[data-docs-body-content] pre.astro-code')).toHaveCount(0);
  await expect(blocks.last().locator('[data-slot="code-block-title"]')).toHaveText('md');
  await expect(blocks.last()).toContainText('## Prepare your project');
  await expect(blocks.last().getByRole('button', { name: 'Copy code' })).toBeVisible();
});

// @terra-test-id docs.site.mdx.task-checkboxes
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
    expect(
      await rows.nth(i).evaluate((element) => {
        const prev = element.previousElementSibling;
        if (!prev) return null;
        return element.getBoundingClientRect().top - prev.getBoundingClientRect().bottom;
      }),
    ).toBe(0);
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
    await page.goto('/1-developer/1-components/2-blocks/18-tabs/');
    const demo = page.locator('[data-docs-block-demo="tabs"]');

    const hostedTab = demo.getByRole('tab', { name: 'Hosted', exact: true });
    await expect(hostedTab).toBeVisible();
    await hostedTab.click();
    await expect(hostedTab).toHaveAttribute('aria-selected', 'true');
    await expect(hostedTab).toHaveAttribute('aria-controls', /.+/);
    await expect(page.locator(`[id="${await hostedTab.getAttribute('aria-controls')}"]`)).toBeVisible();
    await hostedTab.press('ArrowLeft');
    await expect(demo.getByRole('tab', { name: 'Local', exact: true })).toHaveAttribute('aria-selected', 'true');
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

    if ((page.viewportSize()?.width ?? 0) < 768) {
      await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
      await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
    }
    const siteTitle = page.getByRole('link', { name: 'Docs', exact: true }).first();
    await expect(siteTitle).toHaveCSS('font-style', 'normal');
    await siteTitle.hover();
    await expect(siteTitle).toHaveCSS('font-style', 'italic');
    if ((page.viewportSize()?.width ?? 0) < 768) {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeHidden();
    }

    const code = page
      .locator('[data-docs-code-block="view"]')
      .filter({ has: page.locator('[data-slot="code-block-title"]').getByText('sh', { exact: true }) })
      .first();
    await expect(code.locator('[data-slot="code-block-title"]')).toHaveText('sh');
    await expect(code.getByRole('button', { name: 'Copy code' })).toBeVisible();
    await expect(code.locator('.cm-line')).not.toHaveCount(0);
    await expect(code.locator('.cm-line').first()).toContainText('pnpm add @terra-symposium/docs');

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
