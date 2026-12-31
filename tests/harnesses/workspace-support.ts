/**
 * tests/harnesses/workspace-support.ts
 * Provides shared host adapters and page data for workspace harnesses.
 */
/* Shared isolated workspace fixture and viewport contracts. */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test as base } from '@playwright/test';

// TYPES
import type { Page } from '@playwright/test';

export { expect };
export const XL_VIEWPORT_TEST = {
  tag: '@viewport:xl',
  annotation: {
    type: 'viewport-reason',
    description: 'Layout-independent workspace behavior runs once at the canonical desktop width; breakpoint cases set and verify their own widths.',
  },
} as const;
export const DESKTOP_BREAKPOINT_TEST = {
  tag: '@viewport:xl',
  annotation: {
    type: 'viewport-reason',
    description: 'The scenario checks the desktop header at 768 px and the mobile header at 767 px around the md breakpoint.',
  },
} as const;

/**
 * Wait until the workspace shell finishes its initial navigation and document load.
 *
 * @param page - Browser page containing the Docs workspace.
 */
export async function waitForWorkspaceReady(page: Page): Promise<void> {
  await expect(page.locator('[data-docs-shell]').first()).toHaveAttribute('data-loading', 'false', { timeout: 30_000 });
}

/**
 * Opens the drawer on compact screens before interacting with the document tree.
 *
 * @param page - Workspace page with the responsive sidebar.
 */
export async function openWorkspaceTree(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
  }
  await expect(page.getByRole('combobox', { name: 'Tree' })).toBeVisible();
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

export const test = base.extend<{ workspaceSetup: void }>({
  workspaceSetup: [
    async ({ page }, use) => {
      const errs: string[] = [];
      page.on('pageerror', (err) => errs.push(err.stack || err.message || String(err)));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errs.push(msg.text());
      });
      page.on('requestfailed', (request) => {
        errs.push(`Request failed: ${request.method()} ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`);
      });
      await page.addInitScript(() => {
        const resetKey = 'docs-fixture-initialized';
        if (sessionStorage.getItem(resetKey) === 'true') return;
        localStorage.removeItem('docs-workspace-demo-v1');
        sessionStorage.setItem(resetKey, 'true');
      });
      await use();
      expect(errs, 'Unhandled browser errors').toEqual([]);
    },
    { auto: true },
  ],
});
