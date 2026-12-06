import { expect, test } from '@playwright/test';

test(
  'consumer 404 returns visitors to the first available Docs leaf',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The catalog-selected 404 destination is verified in the desktop Docs layout.',
    },
  },
  async ({ page }) => {
    await page.goto('/404.html');
    const returnLink = page.getByRole('link', { name: 'Return to Docs' });
    await expect(returnLink).toBeVisible();
    const href = await returnLink.getAttribute('href');
    expect(href).toMatch(/^\/.+\/$/);

    await returnLink.click();
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page).not.toHaveURL(/404\.html$/);
  },
);
