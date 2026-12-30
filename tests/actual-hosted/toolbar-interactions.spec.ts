/**
 * tests/actual-hosted/toolbar-interactions.spec.ts
 * Verifies editor toolbar mutations against authenticated, actual PostgreSQL-hosted authored content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect } from '@playwright/test';
import { visualTest as test } from '@terra-symposium/reporting/playwright';
import { randomUUID } from 'node:crypto';

// TYPES
import type { Page, TestInfo } from '@playwright/test';
import type { DocsHostDocument } from '../../src/lib/types.js';

const base = 'http://127.0.0.1:4338';
const origin = { path: '0-consumer/1-authoring/1-leaf/index.md', route: '/0-consumer/1-authoring/1-leaf/' };

/**
 * Calls the actual authenticated Docs operation.
 *
 * @param page Authenticated browser page.
 * @param op Actual runtime operation.
 * @param input Operation input.
 *
 * @return The real runtime result.
 */
async function invoke<T>(page: Page, op: string, input: Record<string, unknown>): Promise<T> {
  const response = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op, input } });
  expect(response.ok(), op).toBeTruthy();
  return ((await response.json()) as { data: T }).data;
}

/**
 * Returns the top-level authored editor rather than nested block editors.
 *
 * @param page Hosted browser.
 *
 * @return The real editable body.
 */
function body(page: Page) {
  return page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'));
}

/**
 * Returns the actual visible workspace-level controls.
 *
 * @param page Hosted browser.
 *
 * @return Real workspace toolbar.
 */
function controls(page: Page) {
  return page.getByRole('toolbar', { name: 'Editor controls' }).filter({ has: page.getByRole('button', { name: 'Save', exact: true }) });
}

/**
 * Reads the canonical stored document from PostgreSQL through the actual app.
 *
 * @param page Hosted browser.
 * @param path Stored leaf path.
 *
 * @return Current persisted document.
 */
async function read(page: Page, path: string) {
  return invoke<DocsHostDocument | null>(page, 'read.doc.get', { id: path });
}

/**
 * Selects the requested workspace mode and waits for hydrated state.
 *
 * @param page Hosted browser.
 * @param val Requested mode.
 */
async function mode(page: Page, val: 'Edit' | 'View') {
  await page.getByRole('combobox', { name: 'Mode' }).click();
  await page.getByRole('option', { name: val, exact: true }).click();
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
  if (val === 'Edit') await expect(body(page)).toBeVisible();
  else await expect(page.locator('[data-docs-view-root]').first()).toBeVisible();
}

/**
 * Inserts a short real paragraph at the document end and verifies the browser selection.
 *
 * @param page Hosted browser.
 * @param text Short authored paragraph.
 * @param select Whether to select its text for formatting.
 */
async function append(page: Page, text: string, select = false) {
  await body(page).focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText(text);
  await expect(body(page).getByText(text, { exact: true })).toBeVisible();
  if (select) {
    await body(page).getByText(text, { exact: true }).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe(text);
  }
}

/**
 * Saves through the real workspace controls and observes committed source.
 *
 * @param page Hosted browser.
 * @param path Temporary leaf.
 * @param src Expected source fragment.
 */
async function save(page: Page, path: string, src: string) {
  await controls(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await read(page, path))?.source).toContain(src);
  await expect(controls(page).getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
}

/**
 * Captures a settled real viewport and sends it to the native report renderer.
 *
 * @param page Actual hosted screen.
 * @param info Test metadata.
 */
async function snap(page: Page, info: TestInfo) {
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/**
 * Clones the real authored leaf into a unique disposable page; every test owns only its own row.
 *
 * @param page Fresh browser context.
 * @param action Real UI operations on the isolated copy.
 */
async function withLeaf(page: Page, action: (path: string, route: string) => Promise<void>) {
  expect(
    (
      await page.context().request.post(`${base}/api/auth/sign-in/email`, {
        headers: { origin: base },
        data: {
          email: 'writer-alpha@example.test',
          password: 'Local-Docs-Acceptance-Only-2027!',
          callbackURL: `${base}${origin.route}`,
        },
      })
    ).ok(),
  ).toBeTruthy();
  const authored = await read(page, origin.path);
  if (!authored?.source) throw new Error('Real authored fixture missing.');
  const suffix = randomUUID().slice(0, 8);
  const path = `0-consumer/1-authoring/toolbar-${suffix}.md`;
  const route = `/0-consumer/1-authoring/toolbar-${suffix}/`;
  expect(await read(page, path)).toBeNull();
  await invoke(page, 'write.doc.save', { path, title: `Toolbar ${suffix}`, description: authored.description ?? '', source: authored.source });
  try {
    await page.goto(`${base}${route}`);
    await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
    await mode(page, 'Edit');
    await action(path, route);
  } finally {
    if (await read(page, path)) await invoke(page, 'write.doc.rm', { path });
    expect(await read(page, path)).toBeNull();
  }
}

for (const [label, tag, text, expected] of [
  ['Bold', 'strong', 'Boldcheck', '**Boldcheck**'],
  ['Italic', 'em', 'Italiccheck', '*Italiccheck*'],
] as const) {
  // @terra-test-id docs.actual-hosted.inline-mark-selection
  test(
    `actual hosted ${label} toolbar formats selected text and persists Markdown`,
    {
      annotation: {
        type: 'description',
        description: `Select a short text span with real keys, click the actual ${label} toolbar control, verify formatted editor markup and the persisted Markdown after reload.`,
      },
    },
    async ({ page, visuals }, info) => {
      await withLeaf(page, async (path) => {
        await append(page, text, true);
        await controls(page).getByRole('button', { name: label, exact: true }).click();
        await expect(body(page).locator(tag).getByText(text, { exact: true })).toBeVisible();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => page.evaluate(() => getSelection()?.isCollapsed)).toBe(true);
        await expect(body(page).locator(tag).getByText(text, { exact: true })).toBeVisible();
        if (label === 'Bold') {
          await append(page, 'Followup');
          await expect(body(page).locator(tag).getByText(text, { exact: true })).toBeVisible();
          await expect(body(page)).toContainText('Followup');
        }
        await visuals.capture('formatted-text', { title: `Real ${label} text` });
        await snap(page, info);
        await save(page, path, expected);
        if (label === 'Bold') expect((await read(page, path))?.source).toContain('Followup');
        await page.reload();
        await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
        await mode(page, 'View');
        await expect(page.locator('[data-docs-body-content]').first().locator(tag).getByText(text, { exact: true })).toBeVisible();
        if (label === 'Bold') await expect(page.locator('[data-docs-body-content]').first()).toContainText('Followup');
      });
    },
  );
}

// @terra-test-id docs.actual-hosted.link-selected-text
test(
  'actual hosted Link toolbar inserts a selected-text hyperlink and persists its URL',
  {
    annotation: {
      type: 'description',
      description: 'Use the visible Link toolbar with an actual browser URL prompt, verify the link annotation in the editor, save and reopen stored Markdown with its real href.',
    },
  },
  async ({ page, visuals }, info) => {
    await withLeaf(page, async (path) => {
      const text = 'Linkcheck';
      const href = 'https://example.test/hosted-toolbar';
      await append(page, text, true);
      page.once('dialog', (dialog) => dialog.accept(href));
      await controls(page).getByRole('button', { name: 'Link', exact: true }).click();
      await expect(body(page).getByRole('link', { name: text, exact: true })).toHaveAttribute('href', href);
      await page.keyboard.press('ArrowRight');
      await visuals.capture('link-annotation', { title: 'Real selected-text link' });
      await snap(page, info);
      await save(page, path, `[${text}](${href})`);
      await page.reload();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await mode(page, 'View');
      await expect(page.locator('[data-docs-body-content]').first().getByRole('link', { name: text, exact: true })).toHaveAttribute('href', href);
    });
  },
);

// @terra-test-id docs.actual-hosted.table-cells-accessible
test(
  'actual hosted table insertion and row/column controls persist edited cells',
  {
    annotation: { type: 'description', description: 'Open the real Insert content toolbar, insert a table, add a row and column, enter a new cell value, commit and reopen the persisted table.' },
  },
  async ({ page, visuals }, info) => {
    await withLeaf(page, async (path) => {
      await append(page, 'Tablecheck');
      const tables = body(page).locator('[data-block="table"]');
      // hygiene-ignore single-use -- Snapshot the actual pre-insertion count before the UI mutation, not after it.
      const before = await tables.count();
      await controls(page).getByRole('button', { name: 'Insert content', exact: true }).click();
      await page.getByRole('option', { name: 'Table', exact: true }).click();
      await expect(tables).toHaveCount(before + 1);
      const table = tables.last();
      const rows = await table.locator('tbody tr').count();
      const cols = (await table.getByRole('textbox', { name: /Table cell/ }).count()) / rows;
      await table.getByRole('button', { name: 'Row', exact: true }).click();
      await expect(table.locator('tbody tr')).toHaveCount(rows + 1);
      await table.getByRole('button', { name: 'Column', exact: true }).click();
      await expect(table.getByRole('textbox', { name: /Table cell/ })).toHaveCount((rows + 1) * (cols + 1));
      await table.getByRole('textbox', { name: `Table cell ${rows + 1}, ${cols + 1}`, exact: true }).fill('Cellcheck');
      await expect(table.getByRole('textbox', { name: `Table cell ${rows + 1}, ${cols + 1}`, exact: true })).toHaveValue('Cellcheck');
      await table.scrollIntoViewIfNeeded();
      await visuals.capture('table-controls', { title: 'Real edited table and row/column controls' });
      await snap(page, info);
      await save(page, path, 'Cellcheck');
      await page.reload();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await mode(page, 'View');
      const rendered = page.locator('[data-docs-body-content]').first().getByRole('table').last();
      await expect(rendered.getByRole('row')).toHaveCount(rows + 1);
      const lastRow = rendered.getByRole('row').last();
      await expect(lastRow.getByRole('cell')).toHaveCount(cols + 1);
      await expect(lastRow.getByRole('cell').last()).toHaveText('Cellcheck');
      await expect(lastRow.getByRole('cell').last()).toHaveAccessibleName('Cellcheck');
    });
  },
);

// @terra-test-id docs.actual-hosted.backwards-multi-span
test(
  'actual hosted backwards multi-span selection formats both existing marks and plain text',
  {
    annotation: {
      type: 'description',
      description: 'Select and bold the final word, select the whole paragraph backwards across differently marked spans, apply Italic, save and reopen the combined formatting from PostgreSQL.',
    },
  },
  async ({ page, visuals }, info) => {
    await withLeaf(page, async (path) => {
      await append(page, 'Mark plain');
      await body(page).getByText('Mark plain', { exact: true }).click();
      await page.keyboard.press('End');
      await page.keyboard.press('Control+Shift+ArrowLeft');
      await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe('plain');
      await controls(page).getByRole('button', { name: 'Bold', exact: true }).click();
      await expect(body(page).locator('strong').getByText('plain', { exact: true })).toBeVisible();
      await page.keyboard.press('ArrowRight');
      await body(page).getByText('Mark plain', { exact: true }).click();
      await page.keyboard.press('End');
      await page.keyboard.press('Shift+Home');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const selected = getSelection();
            if (!selected?.rangeCount) return null;
            const range = selected.getRangeAt(0);
            return { text: selected.toString(), backward: selected.anchorNode === range.endContainer && selected.anchorOffset === range.endOffset };
          }),
        )
        .toEqual({ text: 'Mark plain', backward: true });
      await controls(page).getByRole('button', { name: 'Italic', exact: true }).click();
      const isCombined = (element: Element) => ({
        bold: Boolean(element.closest('strong') || element.querySelector('strong')),
        italic: Boolean(element.closest('em') || element.querySelector('em')),
      });
      await expect.poll(() => body(page).getByText('plain', { exact: true }).evaluate(isCombined)).toEqual({ bold: true, italic: true });
      await expect.poll(() => body(page).getByText('Mark', { exact: true }).evaluate(isCombined)).toEqual({ bold: false, italic: true });
      await visuals.capture('backwards-multispan', { title: 'Backwards multi-span selected formatting' });
      await snap(page, info);
      await save(page, path, 'Mark');
      await page.reload();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await mode(page, 'View');
      const rendered = page.locator('[data-docs-body-content]').first();
      await expect.poll(() => rendered.getByText('plain', { exact: true }).evaluate(isCombined)).toEqual({ bold: true, italic: true });
      await expect.poll(() => rendered.getByText('Mark', { exact: true }).evaluate(isCombined)).toEqual({ bold: false, italic: true });
    });
  },
);
