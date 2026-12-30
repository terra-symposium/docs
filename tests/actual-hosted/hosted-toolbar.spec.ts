/**
 * tests/actual-hosted/hosted-toolbar.spec.ts
 * Verifies authored navigation, visual toolbar and page lifecycle through the real hosted Auth/PostgreSQL runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect } from '@playwright/test';
import { visualTest as test } from '@terra-symposium/reporting/playwright';

// TYPES
import type { Page, TestInfo } from '@playwright/test';
import type { DocsHostDocument } from '../../src/lib/types.js';

const base = 'http://127.0.0.1:4338';
const password = 'Local-Docs-Acceptance-Only-2027!';
const installation = { path: '0-consumer/0-installation/0-getting-started.mdx', route: '/0-consumer/0-installation/0-getting-started/' };
const authoring = { path: '0-consumer/1-authoring/1-leaf/index.md', route: '/0-consumer/1-authoring/1-leaf/' };

/**
 * Establishes a real Better Auth session against the disposable runtime and opens a ready authored document.
 *
 * @param page New browser page.
 * @param actor Synthetic account seeded by the actual hosted test launcher.
 * @param route Canonical authored document route.
 */
async function signIn(page: Page, actor: 'writer-alpha' | 'reader-alpha', route: string) {
  const response = await page.context().request.post(`${base}/api/auth/sign-in/email`, {
    headers: { origin: base },
    data: { email: `${actor}@example.test`, password, callbackURL: `${base}${route}` },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto(`${base}${route}`);
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
}

/**
 * Calls an actual hosted operation without substituting an adapter.
 *
 * @param page Authenticated browser page.
 * @param op Runtime operation name.
 * @param input Actual operation payload.
 *
 * @return Production runtime operation result.
 */
async function invoke<T>(page: Page, op: string, input: Record<string, unknown>): Promise<T> {
  const response = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op, input } });
  expect(response.ok(), `Actual runtime ${op}`).toBeTruthy();
  return ((await response.json()) as { data: T }).data;
}

/**
 * Retrieves current stored content rather than local editor draft state.
 *
 * @param page Authenticated browser page.
 * @param path Stored Markdown path.
 *
 * @return Actual document or null if absent.
 */
async function readDoc(page: Page, path: string): Promise<DocsHostDocument | null> {
  return invoke<DocsHostDocument | null>(page, 'read.doc.get', { id: path });
}

/**
 * Selects the shared document mode and waits until its corresponding surface is ready.
 *
 * @param page Authenticated browser page.
 * @param mode Actual workspace view or edit option.
 */
async function mode(page: Page, mode: 'View' | 'Edit') {
  await page.getByRole('combobox', { name: 'Mode' }).click();
  await page.getByRole('option', { name: mode, exact: true }).click();
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
  if (mode === 'Edit') {
    await expect(page.getByRole('toolbar', { name: 'Editor controls' }).filter({ has: page.getByRole('button', { name: 'Save', exact: true }) })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'))).toBeVisible();
  } else {
    await expect(page.locator('[data-docs-view-root]').first()).toBeVisible();
  }
}

/**
 * Reveals the sidebar on small viewports without forcing a different responsive size.
 *
 * @param page Authentic hosted workspace page.
 */
async function sidebar(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    const dialog = page.getByRole('dialog', { name: 'Sidebar' });
    if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(dialog).toBeVisible();
  }
}

/**
 * Captures the settled source-authored browser viewport using the native Reporting attachment.
 *
 * @param page Actual hosted browser page.
 * @param info Native responsive test metadata.
 */
async function snap(page: Page, info: TestInfo) {
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'actual reader follows the authored outline and switches authorised leaves through the real navigation',
  {
    annotation: {
      type: 'description',
      description:
        'A signed-in consumer reads Getting Started, follows a genuine on-page heading anchor, navigates to the Leaf article through the responsive sidebar, and cannot open editor or mutation controls.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'reader-alpha', installation.route);
    const toc = page.getByRole('navigation', { name: 'On this page' });
    await expect(toc).toBeVisible();
    const storage = toc.getByRole('link', { name: 'Jump to Storage', exact: true });
    await expect(storage).toBeVisible();
    await visuals.capture('reader-outline', { title: 'Authored document outline' });
    const href = await storage.getAttribute('href');
    expect(href).toMatch(/^#/);
    await storage.click();
    await expect.poll(() => new URL(page.url()).hash).toBe(href);
    await expect(page.locator('[data-docs-body-content]').first().getByRole('heading', { name: 'Copy link to Storage', exact: true })).toBeInViewport();
    await sidebar(page);
    const leaf = page.locator('[data-sidebar="sidebar"]').getByRole('link', { name: 'Leaf', exact: true });
    await expect(leaf).toBeVisible();
    await leaf.click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(authoring.route));
    if ((page.viewportSize()?.width ?? 0) < 768 && (await page.getByRole('dialog', { name: 'Sidebar' }).isVisible())) await page.keyboard.press('Escape');
    await expect(page.locator('[data-docs-body-content]').first().getByRole('heading', { name: 'Copy link to Audience', exact: true })).toBeVisible();
    // The canonical route must also work after a fresh hosted load before opening the consumer-only menu.
    await page.reload();
    await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
    await expect(page.locator('[data-docs-body-content]').first().getByRole('heading', { name: 'Copy link to Audience', exact: true })).toBeVisible();
    await sidebar(page);
    await leaf.click({ button: 'right', timeout: 5000 });
    await expect(page.getByRole('menuitem', { name: 'Rename leaf', exact: true })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Delete leaf', exact: true })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Copy link', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    if ((page.viewportSize()?.width ?? 0) < 768) {
      const drawer = page.getByRole('dialog', { name: 'Sidebar' });
      if (await drawer.isVisible()) await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
    }
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Version History' })).toHaveCount(0);
    await snap(page, info);
  },
);

// @terra-test-id docs.actual-hosted.visual-toolbar-style-selection
test(
  'actual hosted visual toolbar styles a paragraph and discard restores the saved PostgreSQL document',
  {
    annotation: {
      type: 'description',
      description:
        'Use the real portable-text editor block-style menu, verify a Heading 2 created in the unsaved draft, then discard it and verify both editor and stored Markdown return to the existing document.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'writer-alpha', installation.route);
    const original = await readDoc(page, installation.path);
    expect(original).not.toBeNull();
    const marker = `Unsaved toolbar heading ${info.project.name}`;
    await mode(page, 'Edit');
    const editor = page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'));
    await editor.focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText(marker);
    await expect(editor).toContainText(marker);
    await editor.getByText(marker, { exact: true }).click();
    await page
      .getByRole('toolbar', { name: 'Editor controls' })
      .filter({ has: page.getByRole('button', { name: 'Save', exact: true }) })
      .getByRole('combobox', { name: 'Block type' })
      .click();
    await page.getByRole('option', { name: 'Heading 2', exact: true }).click();
    const styledHeading = editor.getByRole('heading', { level: 2, name: marker, exact: true });
    await expect(styledHeading).toBeVisible();
    await styledHeading.scrollIntoViewIfNeeded();
    await expect(styledHeading).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Discard', exact: true })).toBeEnabled();
    expect(await readDoc(page, installation.path)).toEqual(original);
    await visuals.capture('styled-draft', { title: 'Real unsaved Heading 2 in editor' });
    await snap(page, info);
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(editor).not.toContainText(marker);
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    expect(await readDoc(page, installation.path)).toEqual(original);
    await mode(page, 'View');
    await expect(page.locator('[data-docs-view-root]').first()).not.toContainText(marker);
  },
);

test(
  'actual hosted metadata changes and version-history restore persist through PostgreSQL',
  {
    annotation: {
      type: 'description',
      description:
        'Save two uniquely identifiable title and description revisions via the real editor, open the version-history dialog, restore the earlier revision, save and confirm its persisted metadata after reloading.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'writer-alpha', authoring.route);
    const original = await readDoc(page, authoring.path);
    if (!original) throw new Error('The authored Leaf fixture must exist.');
    const firstTitle = `Leaf revision one ${info.project.name}`;
    const firstDesc = `Earlier authored metadata ${info.project.name}.`;
    const secondTitle = `Leaf revision two ${info.project.name}`;
    const secondDesc = `Later authored metadata ${info.project.name}.`;
    const title = page.getByRole('textbox', { name: 'Title', exact: true });
    const desc = page.getByRole('textbox', { name: 'Description', exact: true });
    const save = page.getByRole('button', { name: 'Save', exact: true });
    try {
      await mode(page, 'Edit');
      await title.fill(firstTitle);
      await desc.fill(firstDesc);
      await save.click();
      await expect.poll(async () => (await readDoc(page, authoring.path))?.title).toBe(firstTitle);
      expect((await readDoc(page, authoring.path))?.description).toBe(firstDesc);
      await expect(save).toBeDisabled();
      await title.fill(secondTitle);
      await desc.fill(secondDesc);
      await save.click();
      await expect.poll(async () => (await readDoc(page, authoring.path))?.title).toBe(secondTitle);
      expect((await readDoc(page, authoring.path))?.description).toBe(secondDesc);
      await expect(save).toBeDisabled();
      await page.getByRole('button', { name: 'Version History' }).click();
      const history = page.getByRole('dialog', { name: 'Version History' });
      await expect(history).toBeVisible();
      await history.getByRole('combobox', { name: 'Select a version' }).click();
      await page.getByRole('option').filter({ hasText: firstTitle }).click();
      await expect(history.getByRole('button', { name: 'Restore', exact: true })).toBeEnabled();
      await visuals.capture('actual-version', { title: 'Stored PostgreSQL document history' });
      await snap(page, info);
      await history.getByRole('button', { name: 'Restore', exact: true }).click();
      await expect(title).toHaveValue(firstTitle);
      await expect(desc).toHaveValue(firstDesc);
      expect((await readDoc(page, authoring.path))?.title).toBe(secondTitle);
      await save.click();
      await expect.poll(async () => (await readDoc(page, authoring.path))?.title).toBe(firstTitle);
      expect((await readDoc(page, authoring.path))?.description).toBe(firstDesc);
      await page.reload();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await expect(title).toHaveValue(firstTitle);
      await expect(desc).toHaveValue(firstDesc);
    } finally {
      await invoke(page, 'write.doc.save', { path: authoring.path, title: original.title, description: original.description ?? '', source: original.source ?? '' });
    }
  },
);

test(
  'actual hosted branch creates a blank draft, opens its canonical editor, saves content and removes the test leaf',
  {
    annotation: {
      type: 'description',
      description:
        'Use the genuine writable Installation branch context menu to create a distinct blank draft; check the server row, canonical editor route, title, description and saved body, then delete only this temporary test leaf.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'writer-alpha', installation.route);
    const suffix = info.project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const title = `Actual lifecycle ${suffix}`;
    const path = `0-consumer/0-installation/actual-lifecycle-${suffix}.md`;
    const route = `/0-consumer/0-installation/actual-lifecycle-${suffix}/`;
    const desc = 'Actual hosted branch draft and save.';
    const marker = 'This content came from the real hosted workspace editor.';
    expect(await readDoc(page, path)).toBeNull();
    try {
      await sidebar(page);
      const branch = page.locator('[data-docs-drop="branch:0-consumer/0-installation"]');
      await expect(branch).toBeVisible();
      await branch.click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Add leaf', exact: true }).click();
      const create = page.getByRole('dialog', { name: 'Add Leaf' });
      await create.getByRole('textbox', { name: 'Leaf title', exact: true }).fill(title);
      await create.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => (await readDoc(page, path))?.title).toBe(title);
      expect((await readDoc(page, path))?.source).toBe('');
      await expect(page).toHaveURL(new RegExp(route));
      if ((page.viewportSize()?.width ?? 0) < 768 && (await page.getByRole('dialog', { name: 'Sidebar' }).isVisible())) await page.keyboard.press('Escape');
      const editor = page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'));
      await expect(editor).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(title);
      await page.getByRole('textbox', { name: 'Description', exact: true }).fill(desc);
      await editor.focus();
      await page.keyboard.insertText(marker);
      await expect(editor).toContainText(marker);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => (await readDoc(page, path))?.source).toContain(marker);
      expect((await readDoc(page, path))?.description).toBe(desc);
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await expect(editor).toBeVisible();
      await expect(editor).toContainText(marker);
      await expect(page.getByRole('textbox', { name: 'Description', exact: true })).toHaveValue(desc);
      await page.evaluate(() => document.fonts.ready);
      const titleInput = page.getByRole('textbox', { name: 'Title', exact: true });
      await expect.poll(() => titleInput.evaluate((input) => input.scrollWidth - input.clientWidth)).toBeLessThanOrEqual(1);
      const editToolbar = page.getByRole('toolbar', { name: 'Editor controls' }).filter({ has: page.getByRole('button', { name: 'Save', exact: true }) });
      await expect
        .poll(() =>
          editToolbar.evaluate((toolbar) => {
            const frame = toolbar.getBoundingClientRect();
            return Array.from(toolbar.querySelectorAll<HTMLElement>('button, [role="combobox"]'))
              .filter((element) => element.getClientRects().length > 0)
              .every((element) => {
                const rect = element.getBoundingClientRect();
                return rect.left >= frame.left - 1 && rect.right <= frame.right + 1 && rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1;
              });
          }),
        )
        .toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
      await visuals.capture('new-leaf', { title: 'Actual persisted newly created leaf' });
      await snap(page, info);
      await page.reload();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await mode(page, 'View');
      await expect(page.locator('[data-docs-body-content]').first()).toContainText(marker);
      await sidebar(page);
      const created = page.getByRole('link', { name: title, exact: true });
      await expect(created).toBeVisible();
      await created.click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Delete leaf', exact: true }).click();
      await page.getByRole('dialog', { name: 'Delete leaf?' }).getByRole('button', { name: 'Delete', exact: true }).click();
      await expect.poll(() => readDoc(page, path)).toBeNull();
    } finally {
      // Best-effort cleanup uses the same guarded runtime and only the unique, initially absent leaf.
      if (await readDoc(page, path)) await invoke(page, 'write.doc.rm', { path });
      expect(await readDoc(page, path)).toBeNull();
    }
  },
);
