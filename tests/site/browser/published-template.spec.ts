/**
 * tests/site/browser/published-template.spec.ts
 * Exercises real published documentation content and responsive interactions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { visualTest as test } from '@terra-symposium/reporting/playwright';
import { expect } from '@playwright/test';

// TYPES
import type { Page, TestInfo } from '@playwright/test';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

const workspace = '/1-developer/1-components/0-workspace/';
const gettingStarted = '/0-consumer/0-installation/0-getting-started/';
/**
 * Opens the built route and verifies that its document fits the viewport.
 *
 * @param page Browser page.
 * @param route Actual route to open.
 *
 * @return Nothing; the route is loaded.
 */
async function open(page: Page, route: string) {
  expect((await page.goto(route, { waitUntil: 'networkidle' }))?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('combobox', { name: 'Mode' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}
/**
 * Opens the mobile drawer when necessary to expose the navigation controls.
 *
 * @param page Browser page.
 *
 * @return Nothing; navigation controls are exposed.
 */
async function sidebar(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
  }
  await expect(page.getByRole('combobox', { name: 'Tree' })).toBeVisible();
}
/**
 * Archives the settled, actual browser viewport in the native visual reporter.
 *
 * @param page Browser page.
 * @param info Native test metadata.
 *
 * @return Nothing; attaches the real viewport screenshot.
 */
async function snap(page: Page, info: TestInfo) {
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'Published template — Workspace outline and rendered article',
  { annotation: { type: 'description', description: 'Open the actual Workspace article, verify title, responsive sidebar, rendered image and outline, then jump to the real Routes heading.' } },
  async ({ page }, info) => {
    await open(page, workspace);
    await expect(page.getByRole('heading', { name: 'Workspace', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeDisabled();
    await expect(page.getByRole('img', { name: 'A document tree beside the active page' })).toBeVisible();
    const jump = page.getByRole('link', { name: 'Jump to Routes', exact: true });
    await expect(jump).toBeVisible();
    await snap(page, info);
    await jump.click();
    await expect(page.getByRole('heading', { name: 'Routes', exact: true })).toBeInViewport();
  },
);
test(
  'Published template — responsive tree chooser',
  { annotation: { type: 'description', description: 'Open the real navigation tree chooser, verify Consumer and Developer options, then choose Consumer and navigate through Getting Started.' } },
  async ({ page }, info) => {
    await open(page, workspace);
    await sidebar(page);
    await page.getByRole('combobox', { name: 'Tree' }).click();
    await expect(page.getByRole('option', { name: 'Consumer', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Developer', exact: true })).toBeVisible();
    await expect(page.getByRole('listbox')).toHaveCSS('opacity', '1');
    await snap(page, info);
    await page.getByRole('option', { name: 'Consumer', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Getting Started', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Getting Started', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Getting Started', exact: true })).toBeVisible();
  },
);
test(
  'Published template — real ranked search',
  {
    annotation: {
      type: 'description',
      description: 'Open search from actual public navigation, query the live generated search index and use a ranked result to open the actual Getting Started page.',
    },
  },
  async ({ page }, info) => {
    await open(page, workspace);
    await sidebar(page);
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    const input = page.getByPlaceholder('Search documentation…');
    await expect(input).toBeVisible();
    await input.fill('Getting Started');
    const result = page.getByRole('option').filter({ hasText: 'Getting Started' }).first();
    await expect(result).toBeVisible();
    await snap(page, info);
    await result.click();
    await expect(page.getByRole('heading', { name: 'Getting Started', exact: true })).toBeVisible();
  },
);
test(
  'Published template — attachments and category filter',
  { annotation: { type: 'description', description: 'Switch the actual Workspace article to Attachments, verify the real empty state and category toggles, then return to the document.' } },
  async ({ page }, info) => {
    await open(page, workspace);
    await page.getByRole('combobox', { name: 'Mode' }).click();
    await page.getByRole('option', { name: 'Attachments', exact: true }).click();
    const bar = page.getByRole('toolbar');
    await expect(bar).toBeVisible();
    for (const category of ['document', 'image', 'youtube', 'website', 'tsdocs', 'other'])
      await expect(bar.getByRole('button', { name: category, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await bar.getByRole('button', { name: 'image', exact: true }).click();
    await expect(bar.getByRole('button', { name: 'image', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText('No attachments found.')).toBeVisible();
    await snap(page, info);
    await page.getByRole('combobox', { name: 'Mode' }).click();
    await page.getByRole('option', { name: 'View', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Setup', exact: true })).toBeVisible();
  },
);
test(
  'Published template — real authored manual tabs',
  { annotation: { type: 'description', description: 'Switch the real Getting Started article from Automatic to Manual, verify the authored React integration guidance and actual tab selection.' } },
  async ({ page }, info) => {
    await open(page, gettingStarted);
    const tab = page.getByRole('tab', { name: 'Manual', exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const panel = page.getByRole('tabpanel', { name: 'Manual', exact: true });
    await expect(panel).toContainText('Customise your Docs site through a React application.');
    await panel.scrollIntoViewIfNeeded();
    await snap(page, info);
  },
);
test(
  'Published template — real authored code copy',
  { annotation: { type: 'description', description: 'Use the actual Getting Started CLI code block, copy its unmodified command to the browser clipboard, and verify success feedback.' } },
  async ({ page }, info) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, gettingStarted);
    const panel = page.getByRole('tabpanel', { name: 'Automatic', exact: true });
    const copy = panel.getByRole('button', { name: 'Copy code' });
    await expect(copy).toBeVisible();
    await copy.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('pnpm dlx @terra-symposium/docs init my-docs');
    await expect(panel.getByRole('button', { name: /Copied/ })).toBeVisible();
    await snap(page, info);
  },
);
test(
  'Published template — real README link navigation',
  {
    annotation: { type: 'description', description: 'Follow the actual README-backed home article’s Getting Started link and confirm the published destination content, without altering any source.' },
  },
  async ({ page }, info) => {
    await open(page, '/');
    const link = page.getByRole('link', { name: 'consumer getting started guide', exact: true });
    await expect(link).toHaveAttribute('href', gettingStarted);
    await link.click();
    await expect(page.getByRole('heading', { name: 'Getting Started', exact: true })).toBeVisible();
    await snap(page, info);
  },
);

test('Published template — migrated Blocks guide retains interactive guidance', async ({ page }, info) => {
  await open(page, '/0-consumer/1-authoring/2-blocks/');
  const trigger = page.getByRole('button', { name: 'Frontmatter example', exact: true });
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const guidance = page.locator('.block-guidance').first();
  await expect(guidance).toBeVisible();
  const code = guidance.getByRole('tab', { name: /Code \(MDX\)/ });
  await code.click();
  await expect(code).toHaveAttribute('aria-selected', 'true');
  await guidance.getByRole('tab', { name: /Rendered/ }).click();
  await expect(guidance.getByRole('tab', { name: /Rendered/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('{/* prettier-ignore */}', { exact: true })).toHaveCount(0);
  await snap(page, info);
});

test('Published template — migrated consumer guide retains keyboard tabs and image', async ({ page }, info) => {
  await open(page, '/0-consumer/2-audience-profiles/1-consumer/');
  const markdown = page.getByRole('tab', { name: 'Markdown', exact: true });
  const ui = page.getByRole('tab', { name: 'User interface', exact: true });
  await expect(ui).toHaveAttribute('aria-selected', 'true');
  await markdown.click();
  await expect(page.getByRole('tabpanel', { name: 'Markdown' })).toBeVisible();
  await markdown.press('ArrowLeft');
  await expect(ui).toHaveAttribute('aria-selected', 'true');
  const img = page.getByRole('img', { name: 'The Text menu open with Heading 2 available' });
  await expect(img).toHaveAttribute('src', '/_docs/assets/0-consumer/1-authoring/2-blocks/_block-type-menu.png');
  await img.evaluate((el: HTMLImageElement) => el.decode());
  await img.scrollIntoViewIfNeeded();
  await snap(page, info);
});

test('Published template — migrated university guide retains diagram nodes and edges', async ({ page }, info) => {
  await open(page, '/0-consumer/2-audience-profiles/3-university/');
  const diagram = page.locator('[data-docs-editor-block="Nodes"]').first();
  await expect(diagram).toBeVisible();
  await expect(diagram.locator('.react-flow__node')).toHaveCount(5);
  await expect(diagram.locator('.react-flow__edge')).toHaveCount(4);
  await expect(diagram.getByText('Read sources', { exact: true })).toBeVisible();
  await expect(diagram.getByText('Repair and repeat', { exact: true })).toBeVisible();
  await expect(page.locator('[data-docs-node-error]')).toHaveCount(0);
  await diagram.scrollIntoViewIfNeeded();
  await snap(page, info);
});
