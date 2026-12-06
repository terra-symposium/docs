import { expect, test } from '@playwright/test';

// @terra-test-id docs.site.static-code.clipboard-success
test(
  'published code fixture exposes a language-labelled copy action and copies its source',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description:
        'Copy controls remain labelled and operable in the published desktop code block.',
    },
  },
  async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/1-developer/0-repository/0-overview/');
    await addCodeBlock(page, 'typescript', 'const copied = true;');
    const button = page.getByRole('button', { name: 'Copy typescript code' }).last();
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveText('Copied');
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe('const copied = true;');
    await expect(button).toHaveText('Copy', { timeout: 3000 });
  },
);

// @terra-test-id docs.site.static-code.clipboard-failure
test(
  'published code fixture reports clipboard failure and restores the label',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Failure feedback and retry label are verified at the owning desktop layout.',
    },
  },
  async ({ page }) => {
    await page.goto('/1-developer/0-repository/0-overview/');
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
    const button = page.getByRole('button', { name: 'Copy typescript code' }).last();
    await button.click();
    await expect(button).toHaveText('Copy failed');
    await expect(button).toHaveText('Copy', { timeout: 3000 });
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
    await page.goto('/1-developer/0-repository/0-overview/');
    await addCodeBlock(page, 'typescript', 'const inserted = true;');
    await expect(page.getByRole('button', { name: 'Copy typescript code' }).last()).toBeVisible();
  },
);

async function addCodeBlock(
  page: import('@playwright/test').Page,
  language: string,
  source: string,
): Promise<void> {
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
      document.body.append(wrapper);
    },
    { language, source },
  );
}
