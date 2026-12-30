/**
 * tests/actual-hosted/hosted.spec.ts
 * Exercises actual Docs runtime Auth, authorised navigation/search, browser edits and PostgreSQL persistence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect } from '@playwright/test';
import { visualTest as test } from '@terra-symposium/reporting/playwright';

// TYPES
import type { Page, TestInfo } from '@playwright/test';
import type { DocsHostDocument, DocsHostTreeNode } from '../../src/lib/types.js';

const base = 'http://127.0.0.1:4338';
const password = 'Local-Docs-Acceptance-Only-2027!';
const consumer = { path: '0-consumer/0-installation/0-getting-started.mdx', route: '/0-consumer/0-installation/0-getting-started/' };
const authoring = { path: '0-consumer/1-authoring/1-leaf/index.md', route: '/0-consumer/1-authoring/1-leaf/' };
const developer = { path: '1-developer/0-overview/0-overview.mdx', route: '/1-developer/0-overview/0-overview/' };
/** One of the real disposable Better Auth identities with path-specific warrants. */
type Actor = 'writer-alpha' | 'reader-alpha' | 'writer-beta';

/**
 * Establishes a real signed Better Auth session and navigates to an actual hosted document.
 *
 * @param page Browser page in the disposable local runner.
 * @param actor Synthetic credential identity.
 * @param route Actual authored document route.
 */
async function signIn(page: Page, actor: Actor, route: string) {
  await page.context().clearCookies();
  const response = await page
    .context()
    .request.post(`${base}/api/auth/sign-in/email`, { headers: { origin: base }, data: { email: `${actor}@example.test`, password, callbackURL: `${base}${route}` } });
  expect(response.ok(), `Actual Better Auth session (${actor})`).toBeTruthy();
  await page.goto(`${base}${route}`);
  await expect(page.locator('[data-docs-shell]').first()).toBeVisible();
}

/**
 * Reads one authorised stored document through the production runtime operation endpoint.
 *
 * @param page Authenticated browser page.
 * @param path Exact stored Markdown path.
 *
 * @return The actual returned document record.
 */
async function readDoc(page: Page, path: string): Promise<DocsHostDocument> {
  const response = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op: 'read.doc.get', input: { id: path } } });
  expect(response.ok()).toBeTruthy();
  return ((await response.json()) as { data: DocsHostDocument }).data;
}

/**
 * Reads the production runtime navigation payload, which must expose only authorised records.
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
 * Opens the actual workspace editor using the public mode selector.
 *
 * @param page Authenticated hosted workspace page.
 */
async function edit(page: Page) {
  const mode = page.getByRole('combobox', { name: 'Mode' });
  await mode.click();
  await page.getByRole('option', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'))).toBeVisible();
}

/**
 * Opens the mobile navigation when necessary to expose actual search controls.
 *
 * @param page Browser page.
 *
 * @return Completion after revealing the real sidebar.
 */
async function sidebar(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Search (Cmd+K)' })).toBeVisible();
}

/**
 * Archives the settled real viewport using the native Reporting visual attachment contract.
 *
 * @param page Browser page.
 * @param info Native test metadata.
 *
 * @return Completion after attaching the actual viewport screenshot.
 */
async function snap(page: Page, info: TestInfo) {
  await page.evaluate(() => document.fonts.ready);
  await info.attach('visual', { body: await page.screenshot({ animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'actual Docs Auth form and real authored leaf render at each responsive width',
  { annotation: { type: 'description', description: 'Use the actual staged sign-in form, verify an authenticated authored direct MDX leaf and responsive viewport without horizontal overflow.' } },
  async ({ page, visuals }, info) => {
    const unauth = await page.request.get(`${base}/api/docs?path=${encodeURIComponent(consumer.route)}`);
    expect(unauth.status()).toBe(401);
    await page.goto(`${base}${consumer.route}`);
    const authDialog = page.getByRole('dialog', { name: 'Sign in' });
    await expect(authDialog).toBeVisible();
    await expect(authDialog).toHaveCSS('opacity', '1');
    await expect.poll(() => authDialog.evaluate((dialog) => getComputedStyle(dialog).backgroundColor)).toMatch(/^rgb\(/);
    await page.evaluate(() => document.fonts.ready);
    await visuals.capture('signin', { title: 'Actual hosted sign-in' });
    await page.getByLabel('Email', { exact: true }).fill('writer-alpha@example.test');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.locator('[data-docs-shell]').first()).toBeVisible();
    await expect(page.locator('[data-docs-body-content]').first()).toContainText('Prerequisites');
    await expect(page.getByRole('combobox', { name: 'Mode' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await snap(page, info);
  },
);

test(
  'real Auth path warrants protect document, tree and search across reader and writer accounts',
  {
    annotation: {
      type: 'description',
      description: 'Sign in as a read-only consumer, verify the absent Edit mode and server write denial, then switch to the isolated developer writer and verify authorised tree and search indexes.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'reader-alpha', consumer.route);
    await expect(page.locator('[data-docs-body-content]').first()).toContainText('Prerequisites');
    await page.getByRole('combobox', { name: 'Mode' }).click();
    await expect(page.getByRole('option', { name: 'Edit', exact: true })).toHaveCount(0);
    await visuals.capture('reader-mode', { title: 'Read-only warrant mode' });
    await page.keyboard.press('Escape');
    const denied = await page.request.post(`${base}/api/docs`, { headers: { origin: base }, data: { op: 'write.doc.save', input: { path: consumer.path, title: 'Forbidden', source: 'Forbidden' } } });
    expect(denied.status()).toBe(403);
    const consumerTree = JSON.stringify(await readTree(page));
    expect(consumerTree).toContain(consumer.path);
    expect(consumerTree).not.toContain(developer.path);
    const restricted = await page.request.get(`${base}/api/docs?path=${encodeURIComponent(developer.route)}`);
    expect(restricted.status()).toBe(404);
    const search = await page.request.get(`${base}/api/docs/search-index`);
    expect(search.ok()).toBeTruthy();
    expect(search.headers()['cache-control']).toContain('no-store');
    const results = (await search.json()) as Array<{ href: string; title: string }>;
    expect(results.map((page) => page.href)).toContain(consumer.route);
    expect(results.map((page) => page.href)).not.toContain(developer.route);
    await signIn(page, 'writer-beta', developer.route);
    await expect(page.locator('[data-docs-body-content]').first()).toContainText('Choose a surface');
    const developerTree = JSON.stringify(await readTree(page));
    expect(developerTree).toContain(developer.path);
    expect(developerTree).not.toContain(consumer.path);
    const isolatedSearch = await page.request.get(`${base}/api/docs/search-index`);
    expect(((await isolatedSearch.json()) as Array<{ href: string }>).map((page) => page.href)).not.toContain(consumer.route);
    await snap(page, info);
  },
);

test(
  'actual hosted editor saves a real authored leaf and persists through a fresh signed-in context',
  {
    annotation: {
      type: 'description',
      description:
        'Edit an authored nested index leaf in the actual hosted editor, save through the production PostgreSQL handler, verify the persisted text in a new signed-in browser context, and restore fixture content.',
    },
  },
  async ({ page, browser, visuals }, info) => {
    await signIn(page, 'writer-alpha', authoring.route);
    const original = await readDoc(page, authoring.path);
    const marker = `Actual hosted PostgreSQL edit ${info.project.name}.`;
    try {
      await edit(page);
      const editor = page.getByRole('textbox', { name: 'Document editor' }).and(page.locator('[data-pt-editor="true"]:not([data-pt-editor="true"] [data-pt-editor="true"])'));
      await page.evaluate(() => document.fonts.ready);
      await visuals.capture('editor-before', { title: 'Actual authored leaf editor before edit' });
      await editor.focus();
      await expect(editor).toBeFocused();
      await page.keyboard.press('Control+End');
      await page.keyboard.press('Enter');
      await page.keyboard.insertText(marker);
      await expect(editor).toContainText(marker);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => (await readDoc(page, authoring.path)).source ?? '').toContain(marker);
      await page.reload();
      const persistedBody = page.locator('[data-docs-body-content]').first();
      await expect(persistedBody).toContainText(marker);
      const savedText = persistedBody.getByText(marker, { exact: false }).filter({ visible: true }).last();
      await expect(savedText).toBeVisible();
      await savedText.scrollIntoViewIfNeeded();
      await expect(savedText).toBeInViewport();
      await visuals.capture('editor-after', { title: 'Actual saved authored leaf after reload' });
      await snap(page, info);
      const fresh = await browser.newContext({ viewport: info.project.use.viewport ?? { width: 1280, height: 900 } });
      try {
        const second = await fresh.newPage();
        await signIn(second, 'writer-alpha', authoring.route);
        await expect(second.locator('[data-docs-body-content]').first()).toContainText(marker);
      } finally {
        await fresh.close();
      }
    } finally {
      const restored = await page.request.post(`${base}/api/docs`, {
        headers: { origin: base },
        data: { op: 'write.doc.save', input: { path: authoring.path, title: original.title, description: original.description ?? '', source: original.source ?? '' } },
      });
      expect(restored.ok()).toBeTruthy();
    }
  },
);

test(
  'actual hosted search UI opens and follows only path-authorised authored results',
  {
    annotation: {
      type: 'description',
      description:
        'Open the genuine shared search from authenticated navigation, verify a consumer reader can find Getting Started but not restricted Developer Overview, follow the real ranked result and verify isolated developer search after reauthentication.',
    },
  },
  async ({ page, visuals }, info) => {
    await signIn(page, 'reader-alpha', authoring.route);
    await sidebar(page);
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    const input = page.getByPlaceholder('Search documentation…');
    await expect(input).toBeVisible();
    await input.fill('Getting Started');
    const result = page.getByRole('option').filter({ hasText: 'Getting Started' }).first();
    await expect(result).toBeVisible();
    await input.fill('Overview');
    await expect(page.getByRole('option').getByText('Overview', { exact: true })).toHaveCount(0);
    await input.fill('Getting Started');
    await expect(result).toBeVisible();
    await visuals.capture('search-reader', { title: 'Authorised reader search' });
    await snap(page, info);
    await result.click();
    await expect(page).toHaveURL(new RegExp(consumer.route));
    await expect(page.locator('[data-docs-body-content]').first()).toContainText('Prerequisites');
    await signIn(page, 'writer-beta', developer.route);
    await sidebar(page);
    await page.getByRole('button', { name: 'Search (Cmd+K)' }).click();
    await expect(input).toBeVisible();
    await input.fill('Overview');
    await expect(page.getByRole('option').getByText('Overview', { exact: true })).toBeVisible();
    await visuals.capture('search-developer', { title: 'Authorised isolated developer search' });
    await input.fill('Getting Started');
    await expect(page.getByRole('option').getByText('Getting Started', { exact: true })).toHaveCount(0);
  },
);
