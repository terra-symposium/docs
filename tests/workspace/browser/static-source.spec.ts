/**
 * tests/workspace/browser/static-source.spec.ts
 * Checks static document source viewing and editing entry points.
 */
/* Workspace static source browser contracts. */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test, waitForWorkspaceReady } from '../../harnesses/workspace-support';

// DATA
import { XL_VIEWPORT_TEST } from '../../harnesses/workspace-support';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe('read-only static and local source', () => {
  test('static Markdown pages stay read-only while rendering their source', XL_VIEWPORT_TEST, async ({ page: p }) => {
    await p.goto('/0-consumer/0-installation/0-getting-started/');
    await waitForWorkspaceReady(p);
    await expect(p.getByRole('heading', { name: '1. Project' })).toBeVisible();
    await p.getByRole('combobox', { name: 'Mode' }).click();
    await expect(p.getByRole('option', { name: 'View', exact: true })).toBeVisible();
    await expect(p.getByRole('option', { name: 'Edit', exact: true })).toHaveCount(0);
    await expect(p.getByRole('option', { name: 'Code', exact: true })).toHaveCount(0);
    await p.keyboard.press('Escape');
    await expect(p.getByRole('region', { name: 'Content editor' })).toHaveCount(0);
    await expect(p.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  });
  test('Tree reference stays view-only and renders its rich Markdown', XL_VIEWPORT_TEST, async ({ page: p }) => {
    await p.goto('/0-consumer/1-authoring/0-tree/?mode=edit');
    await waitForWorkspaceReady(p);
    await expect(p.locator('[data-docs-shell]')).toHaveAttribute('data-docs-mode', 'view');
    await expect(p.getByRole('main').getByRole('textbox', { name: 'Document editor' })).toHaveCount(0);
    await expect(p.getByRole('heading', { name: 'Editor Surface Crashed' })).toHaveCount(0);
    await expect(p.getByRole('table').filter({ hasText: 'Level' }).first()).toContainText('Level');
    await expect(p.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  });
  test('local embedded workspace stays view-only when its host grants read permission', XL_VIEWPORT_TEST, async ({ page: p }) => {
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
            markdown: '---\ntitle: Start\nsidebar:\n  label: Start\n---\n\n## First step\n\nOriginal text.\n',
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
    await expect(p.getByRole('option', { name: 'View', exact: true })).toBeVisible();
    await expect(p.getByRole('option', { name: 'Edit', exact: true })).toHaveCount(0);
    await p.keyboard.press('Escape');
    await expect(p.getByRole('heading', { name: 'First step' })).toBeVisible();
    await expect(p.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  });
});
