/**
 * tests/site/browser/static-code-blocks.spec.ts
 * Verifies the published documentation browser experience.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.static-code.clipboard-success
test(
  'published code fixture exposes a language-labelled copy action and copies its source',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Copy controls remain labelled and operable in the published desktop code block.',
    },
  },
  async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openStablePublishedPage(page);
    await addCodeBlock(page, 'typescript', 'const copied = true;');
    const block = page.locator('[data-docs-code-enhanced="true"]').last();
    await expect(block.locator('[data-slot="code-block-title"]')).toHaveText('typescript');
    const button = block.locator('button').first();
    await expect(button).toHaveAttribute('aria-label', 'Copy code');
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-label', 'Copied code');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('const copied = true;');
  },
);

// @terra-test-id docs.site.static-code.clipboard-failure
test(
  'published code fixture reports clipboard failure and supports retry',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Failure feedback and retry label are verified at the owning desktop layout.',
    },
  },
  async ({ page }) => {
    await openStablePublishedPage(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('clipboard denied');
          },
        },
      });
    });
    await addCodeBlock(page, 'typescript', 'const denied = true;');
    const button = page.locator('[data-docs-code-enhanced="true"]').last().locator('button').first();
    await expect(button).toHaveAttribute('aria-label', 'Copy code');
    await button.click();
    await expect(button).toHaveAttribute('aria-label', 'Copy failed');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => undefined },
      });
    });
    await button.click();
    await expect(button).toHaveAttribute('aria-label', 'Copied code');
  },
);

// @terra-test-id docs.site.static-code.mutation-enhancement
test(
  'published code fixture enhances newly inserted blocks with copy controls',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Mutation enhancement is a DOM contract independent of responsive geometry.',
    },
  },
  async ({ page }) => {
    await openStablePublishedPage(page);
    await addCodeBlock(page, 'typescript', 'const inserted = true;');
    const block = page.locator('[data-docs-code-enhanced="true"]').last();
    await expect(block.locator('[data-slot="code-block-title"]')).toHaveText('typescript');
    await expect(block.getByRole('button', { name: 'Copy code' })).toBeVisible();
  },
);

/**
 * Appends an authored code fixture to exercise the static enhancement observer.
 *
 * @param page Published browser page.
 * @param lang Source language.
 * @param src Source code.
 *
 * @return Nothing; appends the fixture to the rendered article.
 */
async function addCodeBlock(page: import('@playwright/test').Page, lang: string, src: string): Promise<void> {
  await page.evaluate(
    ({ language: lang, source: text }) => {
      const pre = document.createElement('pre');
      pre.className = 'astro-code';
      pre.dataset.language = lang;
      const code = document.createElement('code');
      code.textContent = text;
      pre.append(code);
      const wrapper = document.createElement('div');
      wrapper.className = 'copy';
      wrapper.append(pre);
      const prose = document.querySelector('.prose');
      if (!prose) throw new Error('Published Docs prose root was not found');
      prose.append(wrapper);
    },
    { language: lang, source: src },
  );
}

/**
 * Waits for the actual published page and static enhancement observer.
 *
 * @param page Browser page.
 *
 * @return Nothing; the published surface is ready for tests.
 */
async function openStablePublishedPage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    document.addEventListener(
      'docs:surface-ready',
      () => {
        document.documentElement.dataset.docsSurfaceReady = 'true';
      },
      { once: true },
    );
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.docsStaticEnhancements === 'ready');
  await page.waitForFunction(() => document.documentElement.dataset.docsSurfaceReady === 'true');
}
