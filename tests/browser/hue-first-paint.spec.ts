/**
 * tests/browser/hue-first-paint.spec.ts
 * Verifies the Docs hue and color scheme are calibrated in server-rendered HTML.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe('Docs hue first paint', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`renders calibrated ${colorScheme} colors before JavaScript`, async ({ browser }) => {
      const context = await browser.newContext({ colorScheme, javaScriptEnabled: false });
      const page = await context.newPage();
      for (const route of ['/hue-first-paint/']) {
        await page.goto(route);
        const palette = await page.locator('[data-docs-site-root]').evaluate((root) => {
          const workspace = root.querySelector<HTMLElement>('.theme-scope');
          const siteStyle = getComputedStyle(root);
          const workspaceStyle = workspace ? getComputedStyle(workspace) : null;
          return {
            hue: siteStyle.getPropertyValue('--hue').trim(),
            background: siteStyle.getPropertyValue('--primary-1').trim(),
            foreground: siteStyle.getPropertyValue('--primary-12').trim(),
            rawBackground: siteStyle
              .getPropertyValue(`--primary${siteStyle.colorScheme === 'dark' ? 'Dark' : 'Light'}1`)
              .trim(),
            rawForeground: siteStyle
              .getPropertyValue(`--primary${siteStyle.colorScheme === 'dark' ? 'Dark' : 'Light'}12`)
              .trim(),
            colorScheme: siteStyle.colorScheme,
            workspace: workspaceStyle
              ? {
                  hue: workspaceStyle.getPropertyValue('--hue').trim(),
                  background: workspaceStyle.getPropertyValue('--primary-1').trim(),
                  foreground: workspaceStyle.getPropertyValue('--primary-12').trim(),
                  colorScheme: workspaceStyle.colorScheme,
                }
              : null,
          };
        });
        expect(palette.hue, route).not.toBe('');
        expect(palette.colorScheme, route).toBe(colorScheme);
        expect(palette.background, route).toBe(palette.rawBackground);
        expect(palette.foreground, route).toBe(palette.rawForeground);
        expect(palette.workspace, route).toEqual({
          hue: palette.hue,
          background: palette.background,
          foreground: palette.foreground,
          colorScheme,
        });
      }
      await context.close();
    });
  }
});
