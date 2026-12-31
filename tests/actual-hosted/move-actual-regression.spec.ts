/**
 * tests/actual-hosted/move-actual-regression.spec.ts
 * Verifies actual authenticated leaf moves and sibling ordering against disposable PostgreSQL.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect } from '@playwright/test';
import { visualTest as test } from '@terra-symposium/reporting/playwright';
import { randomUUID } from 'node:crypto';

// TYPES
import type { Page } from '@playwright/test';
import type { DocsHostTreeNode } from '../../src/lib/types.js';

const base = 'http://127.0.0.1:4338';
const seed = '0-consumer/1-authoring/1-leaf/index.md';
/**
 * Invokes an actual authenticated Docs operation against the disposable runtime.
 *
 * @param page Authenticated browser page.
 * @param op Runtime operation name.
 * @param input Real operation payload.
 *
 * @return Parsed operation result.
 */
async function api<T>(page: Page, op: string, input: Record<string, unknown>): Promise<T> {
  const r = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op, input } });
  expect(r.ok(), op).toBeTruthy();
  return (await r.json()).data as T;
}
/**
 * Opens the actual responsive navigation drawer when the sidebar is collapsed.
 *
 * @param page Authenticated hosted workspace.
 */
async function sidebar(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    const dialog = page.getByRole('dialog', { name: 'Sidebar' });
    if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(dialog).toBeVisible();
  }
}

/**
 * Finds a node in the real navigation payload by canonical path.
 *
 * @param nodes Authenticated navigation tree.
 * @param path Exact node path.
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
test(
  'actual drag between authored branches persists unique leaf and must not report a failed move',
  {
    annotation: {
      type: 'description',
      description:
        'Drag an authenticated disposable leaf to a neighboring branch, verify committed full-path writes, preserved text and reconciled active route, and no erroneous failure notification.',
    },
  },
  async ({ page }, info) => {
    const key = `move-proof-${randomUUID().slice(0, 8)}`;
    const oldPath = `0-consumer/1-authoring/${key}.md`;
    const newPath = `0-consumer/0-installation/${key}.md`;
    expect(
      (
        await page.context().request.post(`${base}/api/auth/sign-in/email`, {
          headers: { origin: base },
          data: { email: 'writer-alpha@example.test', password: 'Local-Docs-Acceptance-Only-2027!', callbackURL: `${base}/0-consumer/1-authoring/1-leaf/` },
        })
      ).ok(),
    ).toBeTruthy();
    const original = await api<{ source: string; description?: string }>(page, 'read.doc.get', { id: seed });
    expect(original.source).toBeTruthy();
    expect(await api(page, 'read.doc.get', { id: oldPath })).toBeNull();
    expect(await api(page, 'read.doc.get', { id: newPath })).toBeNull();
    await api(page, 'write.doc.save', { path: oldPath, title: key, description: original.description ?? '', source: original.source });
    const evidence: {
      op: string;
      status: number;
      input: { path?: string; parent?: string; type?: string; id?: string; cur?: string; next?: string; order?: number; field?: string; itemCount?: number };
      result: { error?: string; path?: string };
    }[] = [];
    page.on('response', async (response) => {
      if (response.request().method() !== 'POST' || !response.url().endsWith('/api/docs')) return;
      const request = response.request().postDataJSON();
      if (request.op !== 'write.doc.commit' && request.op !== 'write.doc.reorder') return;
      const payload = request.input ?? {};
      const result = await response.json().catch(() => ({}));
      evidence.push({
        op: request.op,
        status: response.status(),
        input: {
          path: payload.path,
          parent: payload.parent,
          type: payload.type,
          id: payload.id,
          cur: payload.cur,
          next: payload.next,
          order: payload.order,
          field: payload.field,
          itemCount: payload.items?.length,
        },
        result: { error: result.error, path: result.data?.path },
      });
    });
    try {
      await page.goto(`${base}/0-consumer/1-authoring/${key}/`);
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await sidebar(page);
      const src = page.locator(`[data-docs-drop="leaf:${oldPath}"]`);
      const dest = page.locator(`[data-docs-drop="leaf:0-consumer/0-installation/0-getting-started.mdx"]`);
      await expect(src).toBeVisible();
      await expect(dest).toBeVisible();
      await src.hover();
      const handle = src.getByRole('button', { name: 'Reorder item' });
      await expect(handle).toBeVisible();
      // Subscribe before dragging so even an immediately returned reorder response is observed.
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/docs') && r.request().postDataJSON().op === 'write.doc.reorder', { timeout: 10000 }),
        handle.dragTo(dest),
      ]);
      await expect.poll(() => api(page, 'read.doc.get', { id: newPath })).not.toBeNull();
      expect(await api(page, 'read.doc.get', { id: oldPath })).toBeNull();
      expect((await api<{ source: string }>(page, 'read.doc.get', { id: newPath })).source).toBe(original.source);
      const notifications = page.locator('[data-sonner-toast]');
      // Wait for the real asynchronous sidebar handling after the reorder server response.
      if (!response.ok()) await expect(notifications.filter({ hasText: /matching Docs warrant|required|Move failed/i }).first()).toBeVisible();
      await expect(page).toHaveURL(`${base}/0-consumer/0-installation/${key}/`);
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await sidebar(page);
      await expect.poll(() => evidence.filter((e) => e.op === 'write.doc.reorder').length).toBe(2);
      expect(
        evidence
          .filter((e) => e.op === 'write.doc.reorder')
          .every(
            (e) => e.status === 200 && e.input.path?.startsWith('0-consumer/0-installation/') && e.input.parent === '0-consumer/0-installation' && e.input.type === 'leaf' && e.input.id === undefined,
          ),
      ).toBeTruthy();
      console.log(
        'MOVE_EVIDENCE ' +
          JSON.stringify({
            evidence,
            toasts: await notifications.allTextContents(),
            newUI: await page.locator(`[data-docs-drop="leaf:${newPath}"]`).count(),
            oldUI: await src.count(),
            location: page.url(),
            reorderStatus: response.status(),
          }),
      );
      await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
      expect(response.ok(), 'source move commit must not be followed by a failing reorder').toBeTruthy();
      await expect(page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(0);
      await expect(page.locator(`[data-docs-drop="leaf:${newPath}"]`)).toBeVisible();
      expect(await src.count()).toBe(0);
      await expect(page.locator('[data-docs-drop^="branch:"]').getByRole('button', { name: 'Reorder item' })).toHaveCount(0);
    } finally {
      if (await api(page, 'read.doc.get', { id: oldPath })) await api(page, 'write.doc.rm', { path: oldPath });
      if (await api(page, 'read.doc.get', { id: newPath })) await api(page, 'write.doc.rm', { path: newPath });
      expect(await api(page, 'read.doc.get', { id: oldPath })).toBeNull();
      expect(await api(page, 'read.doc.get', { id: newPath })).toBeNull();
    }
  },
);

/** Reorder a disposable unique leaf within an existing writable branch, preserving both documents and active route. */
test(
  'actual sibling reorder changes persisted leaf order without moving storage paths',
  {
    annotation: {
      type: 'description',
      description:
        'Drag a disposable leaf ahead of its existing sibling, verify persisted database order and sidebar order without changing paths or content, and check the active route remains stable.',
    },
  },
  async ({ page }, info) => {
    const key = `order-proof-${randomUUID().slice(0, 8)}`;
    const path = `0-consumer/1-authoring/${key}.md`;
    const parent = '0-consumer/1-authoring';
    expect(
      (
        await page.context().request.post(`${base}/api/auth/sign-in/email`, {
          headers: { origin: base },
          data: { email: 'writer-alpha@example.test', password: 'Local-Docs-Acceptance-Only-2027!', callbackURL: `${base}/0-consumer/1-authoring/1-leaf/` },
        })
      ).ok(),
    ).toBeTruthy();
    const original = await api<{ source: string; description?: string }>(page, 'read.doc.get', { id: seed });
    expect(await api(page, 'read.doc.get', { id: path })).toBeNull();
    await api(page, 'write.doc.save', { path, title: key, description: original.description ?? '', source: original.source });
    try {
      await page.goto(`${base}/0-consumer/1-authoring/${key}/`);
      await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false');
      await sidebar(page);
      const src = page.locator(`[data-docs-drop="leaf:${path}"]`);
      const dest = page.locator(`[data-docs-drop="leaf:${seed}"]`);
      await expect(src).toBeVisible();
      await expect(dest).toBeVisible();
      const nav = await api<DocsHostTreeNode[]>(page, 'read.doc.list', { type: 'nav', pathname: '/', full: true });
      const siblingNodes = findNodeByPath(nav, parent)?.children?.filter((node) => node.type === 'leaf') ?? [];
      const expectedPaths = siblingNodes.map((node) => node.path).filter((siblingPath): siblingPath is string => Boolean(siblingPath));
      expect(expectedPaths).toContain(path);
      const targetIndex = expectedPaths.filter((siblingPath) => siblingPath !== path).indexOf(seed);
      expect(targetIndex, 'the requested destination is present among the current siblings').toBeGreaterThanOrEqual(0);
      const expectedOrder = expectedPaths.filter((siblingPath) => siblingPath !== path);
      expectedOrder.splice(targetIndex, 0, path);
      await src.hover();
      const handle = src.getByRole('button', { name: 'Reorder item' });
      await expect(handle).toBeVisible();
      const writes: { status: number; input: { path: string; parent: string; order: number; type: string } }[] = [];
      let commits = 0;
      page.on('response', (r) => {
        if (r.request().method() !== 'POST' || !r.url().endsWith('/api/docs')) return;
        const req = r.request().postDataJSON();
        if (req.op === 'write.doc.commit') commits++;
        if (req.op === 'write.doc.reorder') writes.push({ status: r.status(), input: req.input });
      });
      await handle.dragTo(dest, { targetPosition: { x: 15, y: 3 } });
      await expect.poll(() => writes.length).toBe(expectedOrder.length);
      expect(commits).toBe(0);
      expect(writes).toEqual(expectedOrder.map((expectedPath, order) => ({ status: 200, input: { path: expectedPath, parent, order, type: 'leaf' } })));
      await expect
        .poll(async () => page.locator(`[data-docs-drop="leaf:${path}"],[data-docs-drop="leaf:${seed}"]`).evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-docs-drop'))))
        .toEqual([`leaf:${path}`, `leaf:${seed}`]);
      const siblingOrder = (await api<{ path: string; children?: { path: string; children?: { path: string }[] }[] }[]>(page, 'read.doc.list', { type: 'nav', pathname: '/', full: true }))
        .find((n) => n.path === '0-consumer')
        ?.children?.find((n) => n.path === parent)
        ?.children?.map((n) => n.path);
      expect(siblingOrder).toEqual(expectedOrder);
      expect((await api<{ source: string }>(page, 'read.doc.get', { id: path })).source).toBe(original.source);
      expect((await api<{ source: string }>(page, 'read.doc.get', { id: seed })).source).toBe(original.source);
      await expect(page).toHaveURL(`${base}/0-consumer/1-authoring/${key}/`);
      await expect(page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(0);
      console.log('ORDER_EVIDENCE ' + JSON.stringify({ writes, commits, siblingOrder, location: page.url() }));
      await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
    } finally {
      if (await api(page, 'read.doc.get', { id: path })) await api(page, 'write.doc.rm', { path });
      expect(await api(page, 'read.doc.get', { id: path })).toBeNull();
    }
  },
);
