/**
 * tests/workspace/browser/static-source.spec.ts
 */
/* Workspace static source browser contracts. */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// NODE
import { readFile } from 'node:fs/promises';

// TEST SUPPORT
import {
  expect,
  test,
  XL_VIEWPORT_TEST,
  waitForWorkspaceReady,
} from '../../harnesses/workspace-support';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe('local source downloads', () => {
  test(
    'static Markdown page downloads its edited source on Save',
    XL_VIEWPORT_TEST,
    async ({ page: p }) => {
      await p.goto('/0-consumer/0-installation/0-getting-started/');
      await waitForWorkspaceReady(p);
      await expect(p.getByRole('heading', { name: '1. Prepare' })).toBeVisible();
      await p.getByRole('combobox', { name: 'Mode' }).click();
      await p.getByRole('option', { name: 'Edit', exact: true }).click();
      await p
        .getByRole('textbox', { name: 'Title', exact: true })
        .fill('Getting started with Docs');
      const editor = p
        .getByRole('region', { name: 'Content editor' })
        .getByRole('textbox', { name: 'Document editor' })
        .first();
      await editor.locator('p').first().click();
      await p.keyboard.press('End');
      await p.keyboard.insertText(' The downloaded file includes this edit.');
      await expect(editor).toContainText('The downloaded file includes this edit.');
      const [download] = await Promise.all([
        p.waitForEvent('download'),
        p.getByRole('button', { name: 'Save', exact: true }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('0-getting-started.md');
      const src = await readFile(await download.path(), 'utf8');
      expect(src).toContain('title: Getting started with Docs');
      expect(src).toContain('The downloaded file includes this edit.');
      expect(src).toContain('## 1. Prepare');
    },
  );
  test(
    'Tree reference editor opens and preserves rich Markdown on Save',
    XL_VIEWPORT_TEST,
    async ({ page: p }) => {
      await p.goto('/0-consumer/1-authoring/0-tree/?mode=edit');
      await waitForWorkspaceReady(p);
      await expect(p.locator('[data-docs-shell]')).toHaveAttribute('data-docs-mode', 'edit');
      await expect(
        p.getByRole('main').getByRole('textbox', { name: 'Document editor' }).first(),
      ).toBeVisible();
      await expect(p.getByRole('heading', { name: 'Editor Surface Crashed' })).toHaveCount(0);
      await p.getByRole('textbox', { name: 'Title', exact: true }).fill('Tree operations');
      const [download] = await Promise.all([
        p.waitForEvent('download'),
        p.getByRole('button', { name: 'Save', exact: true }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('0-tree.md');
      const src = await readFile(await download.path(), 'utf8');
      expect(src).toContain('title: Tree operations');
      expect(src).toContain('| 🧭 Level');
      expect(src).toContain('|||[Local]');
    },
  );
  test(
    'local embedded workspace downloads edited Markdown on Save',
    XL_VIEWPORT_TEST,
    async ({ page: p }) => {
      await p.addInitScript(
        (fixture) => {
          Object.assign(window, { __docsLocalWorkspaceFixture: fixture });
        },
        {
          tree: [
            {
              type: 'branch',
              origName: 'guides',
              title: 'Guides',
              path: 'guides',
              children: [
                {
                  type: 'leaf',
                  origName: 'start',
                  title: 'Start',
                  path: 'docs/start.md',
                  url: '/docs/start/',
                },
              ],
            },
          ],
          pages: [
            {
              id: 'start',
              path: 'docs/start.md',
              pathname: '/docs/start/',
              title: 'Start',
              markdown:
                '---\ntitle: Start\nsidebar:\n  label: Start\n---\n\n## First step\n\nOriginal text.\n',
            },
          ],
          pathname: '/docs/start/',
          title: 'Fixture Docs',
          rootPath: '/docs/',
        },
      );
      await p.goto('/strict-local-workspace-harness/');
      await waitForWorkspaceReady(p);
      await p.getByRole('combobox', { name: 'Mode' }).click();
      await p.getByRole('option', { name: 'Edit', exact: true }).click();
      await p.getByRole('textbox', { name: 'Title', exact: true }).fill('Updated start');
      const [download] = await Promise.all([
        p.waitForEvent('download'),
        p.getByRole('button', { name: 'Save', exact: true }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('start.md');
      const src = await readFile(await download.path(), 'utf8');
      expect(src).toContain('title: Updated start');
      expect(src).toContain('label: Start');
      expect(src).toContain('## First step');
    },
  );
});
