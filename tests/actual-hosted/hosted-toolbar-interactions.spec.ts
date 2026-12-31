/**
 * tests/actual-hosted/hosted-toolbar-interactions.spec.ts
 * Exercises unique hosted toolbar workflows against the real Auth/PostgreSQL runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { appendParagraph } from './paragraph.js';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { visualTest as test } from '@terra-symposium/reporting/playwright';

// TYPES
import type { Browser, Page, TestInfo } from '@playwright/test';
import type { DocsHostDocument, DocsHostTreeNode } from '../../src/lib/types.js';

const base = 'http://127.0.0.1:4338';
/**
 * A unique disposable Markdown page and its corresponding public browser route.
 */
type Fixture = { path: string; route: string; title: string };

/**
 * Clears existing cookies and establishes a genuine disposable Better Auth writer session before navigating to the document.
 *
 * @param page Browser page in the disposable runner.
 * @param route Actual authored browser route.
 */
async function signIn(page: Page, route = '/0-consumer/1-authoring/1-leaf/'): Promise<void> {
  await page.context().clearCookies();
  expect(
    (
      await page.context().request.post(`${base}/api/auth/sign-in/email`, {
        headers: { origin: base },
        data: { email: 'writer-alpha@example.test', password: 'Local-Docs-Acceptance-Only-2027!', callbackURL: `${base}${route}` },
      })
    ).ok(),
    'real disposable Better Auth writer session',
  ).toBeTruthy();
  await page.goto(`${base}${route}`);
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
}

/**
 * Executes an authenticated hosted operation and verifies its HTTP success before decoding the response envelope.
 *
 * @param page Authenticated browser page.
 * @param op Runtime operation name.
 * @param input Operation-specific fields sent to the server.
 *
 * @return The typed data payload returned by the runtime.
 */
async function invoke<T>(page: Page, op: string, input: Record<string, unknown>): Promise<T> {
  const response = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op, input } });
  expect(response.ok(), `real hosted API operation ${op}`).toBeTruthy();
  return ((await response.json()) as { data: T }).data;
}

/**
 * Reads a stored Markdown record through the actual hosted runtime endpoint.
 *
 * @param page Authenticated browser page.
 * @param path Exact stored Markdown path.
 *
 * @return The actual persisted record, or null when absent.
 */
async function readDoc(page: Page, path: string): Promise<DocsHostDocument | null> {
  return invoke<DocsHostDocument | null>(page, 'read.doc.get', { id: path });
}

/**
 * Locates the top-level document editor without matching nested rich-block editors.
 *
 * @param page Browser page containing the document.
 *
 * @return The accessible outer editor locator.
 */
function editor(page: Page) {
  return page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'));
}

/**
 * Scopes toolbar interaction to the main document insertion controls.
 *
 * @param page Browser page containing the document.
 *
 * @return The main toolbar locator.
 */
function mainToolbar(page: Page) {
  return page.locator('[data-docs-main-toolbar]').first();
}

/**
 * Selects the editor control toolbar through its exact Save action.
 *
 * @param page Browser page containing the document.
 *
 * @return The editor actions locator.
 */
function actions(page: Page) {
  return page.getByRole('toolbar', { name: 'Editor controls' }).filter({ has: page.getByRole('button', { name: 'Save', exact: true }) });
}

/**
 * Uses keyboard interaction to append a real line of content at the end of the document.
 *
 * @param page Browser page containing the editor.
 * @param text Unique scenario marker to type.
 */
async function appendLine(page: Page, text: string): Promise<void> {
  await appendParagraph(editor(page), text);
}

/**
 * Saves through the visible toolbar, verifies storage, reloads, and proves the same content exists in a separate signed-in context.
 *
 * @param page Current authenticated browser page.
 * @param browser Browser that creates an independent context.
 * @param info Project viewport metadata for the new context.
 * @param fixture Unique disposable page identity.
 * @param marker Content marker that must persist.
 */
async function saveAndVerify(page: Page, browser: Browser, info: TestInfo, fixture: Fixture, marker: string): Promise<void> {
  await actions(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await readDoc(page, fixture.path))?.source ?? '').toContain(marker);
  await page.reload();
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
  await expect(page.locator('[data-docs-body-content]').first()).toContainText(marker);
  const fresh = await browser.newContext({ viewport: info.project.use.viewport ?? { width: 1280, height: 900 } });
  try {
    const other = await fresh.newPage();
    await signIn(other, fixture.route);
    await expect(other.locator('[data-docs-body-content]').first()).toContainText(marker);
    expect((await readDoc(other, fixture.path))?.source).toContain(marker);
  } finally {
    await fresh.close();
  }
}

/**
 * Attaches the settled actual viewport to native Playwright reporting after fonts are ready.
 *
 * @param page Browser page to capture.
 * @param info Native test attachment metadata.
 */
async function snapshot(page: Page, info: TestInfo): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/**
 * Runs a real toolbar scenario inside a uniquely seeded page and guarantees its cleanup after the visual capture.
 *
 * @param page Browser page in the disposable runner.
 * @param info Native test project metadata.
 * @param purpose Scenario-specific fixture label.
 * @param action Scenario callback receiving the fixture and unique marker.
 */
async function withFixture(page: Page, info: TestInfo, purpose: string, action: (fixture: Fixture, marker: string) => Promise<void>): Promise<void> {
  await signIn(page);
  const project = info.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dir = `0-consumer/1-authoring/hosted-${purpose}-${project}-${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const fixture = { path: `${dir}/index.md`, route: `/${dir}/`, title: `Hosted ${purpose} ${project}` };
  expect(await readDoc(page, fixture.path)).toBeNull();
  expect(
    (
      await page.request.post(`${base}/api/docs`, {
        headers: { origin: base },
        data: { op: 'write.doc.save', input: { path: fixture.path, title: fixture.title, description: 'Unique disposable toolbar fixture.', source: 'Initial toolbar test paragraph.' } },
      })
    ).ok(),
    `create unique hosted fixture ${fixture.path}`,
  ).toBeTruthy();
  try {
    await page.goto(`${base}${fixture.route}`);
    await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
    await page.getByRole('combobox', { name: 'Mode' }).click();
    await page.getByRole('option', { name: 'Edit', exact: true }).click();
    await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
    await expect(editor(page)).toBeVisible();
    await action(fixture, `Toolbar ${purpose} ${info.project.name} ${randomUUID().slice(0, 8)}`);
    await snapshot(page, info);
  } finally {
    expect(
      (
        await page.request.post(`${base}/api/docs`, {
          headers: { origin: base },
          data: { op: 'write.doc.rm', input: { path: fixture.path } },
        })
      ).ok(),
      `remove only unique hosted fixture ${fixture.path}`,
    ).toBeTruthy();
    expect(await readDoc(page, fixture.path)).toBeNull();
  }
}

/**
 * Reads the actual authenticated navigation payload returned by the runtime.
 *
 * @param page Authenticated browser page.
 *
 * @return The authorised navigation tree.
 */
async function readTree(page: Page): Promise<DocsHostTreeNode[]> {
  const response = await page.request.get(`${base}/api/docs?path=/`);
  expect(response.ok()).toBeTruthy();
  return ((await response.json()) as { tree: DocsHostTreeNode[] }).tree;
}

/**
 * Searches every nested navigation branch for an exact fixture title.
 *
 * @param nodes Authorised navigation nodes to inspect.
 * @param title Exact fixture display title.
 *
 * @return The matching node, or undefined when absent.
 */
function findNode(nodes: DocsHostTreeNode[], title: string): DocsHostTreeNode | undefined {
  for (const node of nodes) {
    if (node.title === title) return node;
    const child = node.children ? findNode(node.children, title) : undefined;
    if (child) return child;
  }
  return undefined;
}

/**
 * Locates an authorised navigation node by its exact canonical path.
 *
 * @param nodes Authorised navigation nodes to inspect.
 * @param path Exact path from the real navigation payload.
 *
 * @return The matching node, or undefined when absent.
 */
function findNodeByPath(nodes: DocsHostTreeNode[], path: string): DocsHostTreeNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node;
    const child = node.children ? findNodeByPath(node.children, path) : undefined;
    if (child) return child;
  }
  return undefined;
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'actual Insert content menu exposes enabled choices and inserts a callout',
  {
    annotation: {
      type: 'description',
      description: 'Inspect every enabled insertion choice, insert a callout, verify the expanded state closes, and prove the edited document persists across separate signed-in sessions.',
    },
  },
  async ({ page, browser }, info) => {
    await withFixture(page, info, 'insert-menu', async (fixture, marker) => {
      await appendLine(page, marker);
      await mainToolbar(page).getByRole('button', { name: 'Insert content' }).click();
      for (const label of ['Math', 'Code', 'Receive value', 'Add attachment', 'Nodes', 'Quiz generator', 'TypeScript docs', 'Raw', 'Table', 'Callout'])
        await expect(page.getByText(label, { exact: true }).last()).toBeVisible();
      await page.getByText('Callout', { exact: true }).last().click();
      await expect(page.getByRole('note')).toBeVisible();
      await expect(mainToolbar(page).getByRole('button', { name: 'Insert content' })).toHaveAttribute('aria-expanded', 'false');
      await saveAndVerify(page, browser, info, fixture, marker);
    });
  },
);

test(
  'actual table insertion and row and column controls persist through a fresh session',
  {
    annotation: {
      type: 'description',
      description: 'Insert a real table, exercise row and column controls, verify exact structural growth, and prove the edited document persists across independent sessions.',
    },
  },
  async ({ page, browser }, info) => {
    await withFixture(page, info, 'table', async (fixture, marker) => {
      await appendLine(page, marker);
      const tables = page.locator('[data-block="table"]');
      // hygiene-ignore single-use -- Capture the pre-insertion count before clicking the real toolbar action.
      const before = await tables.count();
      await mainToolbar(page).getByRole('button', { name: 'Insert content' }).click();
      await page.getByText('Table', { exact: true }).last().click();
      await expect(tables).toHaveCount(before + 1);
      const table = tables.last();
      const rows = await table.locator('tbody tr').count();
      const cells = await table.getByRole('textbox', { name: /Table cell/ }).count();
      await table.getByRole('button', { name: 'Row', exact: true }).click();
      await expect(table.locator('tbody tr')).toHaveCount(rows + 1);
      await table.getByRole('button', { name: 'Column', exact: true }).click();
      await expect(table.getByRole('textbox', { name: /Table cell/ })).toHaveCount(cells + Math.max(1, Math.floor(cells / rows)) + rows + 1);
      await saveAndVerify(page, browser, info, fixture, marker);
    });
  },
);

test(
  'actual Attachments mode opens and returns to the editable hosted document',
  { annotation: { type: 'description', description: 'Switch to Attachments mode, verify the empty state, and return to the visible editor without creating a dirty draft.' } },
  async ({ page }, info) => {
    await withFixture(page, info, 'attachments', async () => {
      await page.getByRole('combobox', { name: 'Mode' }).click();
      await page.getByRole('option', { name: 'Attachments', exact: true }).click();
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await expect(page.locator('[data-docs-attachments]')).toBeVisible();
      await expect(page.getByText('No attachments found.', { exact: true })).toBeVisible();
      await page.getByRole('combobox', { name: 'Mode' }).click();
      await page.getByRole('option', { name: 'Edit', exact: true }).click();
      await expect(editor(page)).toBeVisible();
      await expect(actions(page).getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    });
  },
);

test(
  'actual leaf context menu renames a unique hosted page and persists the route',
  {
    annotation: {
      type: 'description',
      description: 'Create a unique leaf through the context menu, verify root and nested path resolution, rename through the dialog, and prove the new stored path replaces the old one.',
    },
  },
  async ({ page }, info) => {
    await signIn(page);
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const originalTitle = `Hosted Rename ${info.project.name} ${suffix}`;
    const renamedTitle = `${originalTitle} changed`;
    const probeTitle = `Path Probe ${suffix}`;
    const probeSlug = `path-probe-${suffix}`;
    expect(await invoke<{ path: string; dir: string }>(page, 'read.doc.resolvePath', { path: '0-consumer/1-authoring/old.md', title: probeTitle })).toEqual({
      path: `0-consumer/1-authoring/${probeSlug}.md`,
      dir: '0-consumer/1-authoring',
    });
    expect(await invoke(page, 'read.doc.resolvePath', { path: 'old.mdx', title: probeTitle })).toEqual({ path: `${probeSlug}.md`, dir: '.' });
    expect(await invoke(page, 'read.doc.resolvePath', { path: '0-consumer/1-authoring/', title: probeTitle })).toEqual({
      path: `0-consumer/1-authoring/${probeSlug}.md`,
      dir: '0-consumer/1-authoring',
    });
    let path: string | undefined;
    let renamedPath: string | undefined;
    try {
      if ((page.viewportSize()?.width ?? 0) < 768) {
        await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
        await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
      }
      const branch = page.locator('[data-docs-drop="branch:0-consumer/1-authoring"]');
      await expect(branch).toBeVisible();
      await branch.click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Add leaf', exact: true }).click();
      const create = page.getByRole('dialog', { name: 'Add Leaf' });
      await create.getByRole('textbox', { name: 'Leaf title', exact: true }).fill(originalTitle);
      await create.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => findNode(await readTree(page), originalTitle)?.path ?? '').not.toBe('');
      path = findNode(await readTree(page), originalTitle)?.path;
      expect(path).toBeTruthy();
      await page.getByRole('link', { name: originalTitle, exact: true }).click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Rename leaf', exact: true }).click();
      const rename = page.getByRole('dialog', { name: 'Rename leaf' });
      await rename.getByRole('textbox').fill(renamedTitle);
      // hygiene-ignore single-use -- Install the exact POST response listener before dispatching the rename action.
      const commitResponse = page.waitForResponse((response) => {
        const request = response.request();
        if (request.method() !== 'POST' || !request.url().endsWith('/api/docs')) return false;
        try {
          return request.postDataJSON()?.op === 'write.doc.commit';
        } catch {
          return false;
        }
      });
      await rename.getByRole('button', { name: 'Save', exact: true }).click();
      const committed = await commitResponse;
      const result = (await committed.json()) as { data?: { path?: string } };
      expect(committed.ok() && result.data?.path, `rename commit response: ${JSON.stringify(result)}`).toBeTruthy();
      if ((page.viewportSize()?.width ?? 0) < 768) await page.keyboard.press('Escape');
      await expect(page.getByRole('link', { name: renamedTitle, exact: true })).toBeVisible();
      renamedPath = `${(path ?? '').slice(0, (path ?? '').lastIndexOf('/'))}/${renamedTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, '-')
        .replace(/^-|-$/gu, '')}.md`;
      expect(result.data?.path).toBe(renamedPath);
      // hygiene-ignore single-use -- Poll a captured immutable path; the mutable cleanup path remains outside this callback.
      const finalPath = renamedPath;
      await expect.poll(async () => (await readDoc(page, finalPath)) !== null).toBe(true);
      expect(await readDoc(page, path ?? '')).toBeNull();
      await snapshot(page, info);
    } finally {
      for (const fixturePath of new Set([path, renamedPath].filter((val): val is string => Boolean(val)))) await invoke(page, 'write.doc.rm', { path: fixturePath });
    }
  },
);

test(
  'actual navigation moves a uniquely titled hosted leaf between authorised branches',
  { annotation: { type: 'description', description: 'Drag a unique hosted leaf between authorised branches and verify both successful reorder requests and the persisted destination document.' } },
  async ({ page }, info) => {
    const moveResponses: Array<{ op: string; status: number; input: Record<string, unknown>; body: unknown }> = [];
    const responseTasks: Promise<void>[] = [];
    page.on('response', (response) => {
      const request = response.request();
      if (request.method() !== 'POST' || !request.url().endsWith('/api/docs')) return;
      let op: unknown;
      try {
        op = request.postDataJSON()?.op;
      } catch {
        return;
      }
      if (typeof op !== 'string' || !op.startsWith('write.doc.')) return;
      const input = request.postDataJSON()?.input;
      responseTasks.push(
        (async () => {
          let body: unknown;
          try {
            body = await response.json();
          } catch {
            body = null;
          }
          moveResponses.push({ op, status: response.status(), input: input as Record<string, unknown>, body });
        })(),
      );
    });
    await signIn(page);
    const title = `Hosted Move ${info.project.name} ${randomUUID().replaceAll('-', '').slice(0, 10)}`;
    let path: string | undefined;
    try {
      if ((page.viewportSize()?.width ?? 0) < 768) {
        await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
        await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
      }
      await page.locator('[data-docs-drop="branch:0-consumer/1-authoring"]').click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Add leaf', exact: true }).click();
      const create = page.getByRole('dialog', { name: 'Add Leaf' });
      await create.getByRole('textbox', { name: 'Leaf title', exact: true }).fill(title);
      await create.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => findNode(await readTree(page), title)?.path ?? '').not.toBe('');
      path = findNode(await readTree(page), title)?.path;
      expect(path).toBeTruthy();
      const targetPath = '0-consumer/0-installation/0-getting-started.mdx';
      const destination = findNodeByPath(await readTree(page), '0-consumer/0-installation');
      const expectedPaths = (destination?.children ?? [])
        .filter((node) => node.type === 'leaf')
        .map((node) => node.path)
        .filter((nodePath): nodePath is string => Boolean(nodePath));
      const targetIndex = expectedPaths.indexOf(targetPath);
      expect(targetIndex, 'destination target exists in the authenticated navigation tree').toBeGreaterThanOrEqual(0);
      const sourcePath = path!;
      expectedPaths.splice(targetIndex, 0, sourcePath);
      await page.locator('[data-docs-drop="branch:0-consumer/0-installation"]').click();
      const tgt = page.locator(`[data-docs-drop="leaf:${targetPath}"]`);
      await expect(tgt).toBeVisible();
      await page
        .locator('[data-docs-drop^="leaf:"]')
        .filter({ hasText: title })
        .first()
        .getByRole('button', { name: 'Reorder item' })
        .dragTo(tgt, { targetPosition: { x: 12, y: 8 } });
      await expect.poll(async () => findNode(await readTree(page), title)?.path ?? '').toContain('0-consumer/0-installation/');
      const moved = findNode(await readTree(page), title);
      if (moved?.path) path = moved.path;
      expect(moved?.path).toBeTruthy();
      const movedIndex = expectedPaths.indexOf(sourcePath);
      expect(movedIndex).toBeGreaterThanOrEqual(0);
      expectedPaths[movedIndex] = moved!.path!;
      await expect.poll(() => moveResponses.filter(({ op }) => op === 'write.doc.reorder').length).toBe(expectedPaths.length);
      await Promise.all(responseTasks);
      const reorderResponses = moveResponses.filter(({ op }) => op === 'write.doc.reorder');
      expect(reorderResponses.map(({ status }) => status)).toEqual(expectedPaths.map(() => 200));
      expect(reorderResponses.map(({ input }) => input)).toEqual(expectedPaths.map((expectedPath, order) => ({ path: expectedPath, parent: '0-consumer/0-installation', order, type: 'leaf' })));
      await info.attach('move-api-trace', { body: JSON.stringify(moveResponses, null, 2), contentType: 'application/json' });
      await expect(page.getByText('Move failed', { exact: true })).toHaveCount(0);
      expect(await readDoc(page, moved?.path ?? '')).not.toBeNull();
      await snapshot(page, info);
    } finally {
      const persistedPath = findNode(await readTree(page).catch(() => []), title)?.path;
      for (const cleanupPath of new Set([path, persistedPath].filter((candidate): candidate is string => Boolean(candidate)))) await invoke(page, 'write.doc.rm', { path: cleanupPath });
    }
  },
);

test(
  'actual hosted leaf export downloads a real ZIP archive',
  { annotation: { type: 'description', description: 'Download a real hosted leaf through its context-menu export dialog and verify the browser receives a ZIP archive.' } },
  async ({ page }, info) => {
    await signIn(page);
    if ((page.viewportSize()?.width ?? 0) < 768) {
      await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
      await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
    }
    const leaf = page.getByRole('link', { name: 'Leaf', exact: true });
    await expect(leaf).toBeVisible();
    await leaf.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Download leaf', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // hygiene-ignore single-use -- Register the download listener before triggering the browser save action.
    const pending = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download ZIP', exact: true }).click();
    expect((await pending).suggestedFilename()).toMatch(/\.zip$/iu);
    await snapshot(page, info);
  },
);
