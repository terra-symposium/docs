/**
 * tests/site/browser/quiz-demo.spec.ts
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

// @terra-test-id docs.site.quiz-demo.generated-questions
test('published code fixture Docs quiz demo cycles selected question types through its deterministic response', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/quiz-demo/');
  await expect(page.locator('astro-island[component-export="QuizDemo"]')).toBeAttached();
  await page.waitForFunction(() => {
    const hydratedIsland = document.querySelector('astro-island[component-export="QuizDemo"]');
    return hydratedIsland !== null && !hydratedIsland.hasAttribute('ssr');
  });

  await expect(page.getByRole('heading', { name: 'Generate a quiz from a leaf' })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Course Leaf' })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeHidden();
  }
  const gen = page.locator('.toolbar-scroll').getByRole('button', { name: 'Generate quiz' });
  await expect(gen).toBeVisible();
  await gen.click();

  const dialog = page.getByRole('dialog', { name: 'Generate a quiz' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Number of questions').fill('3');
  await dialog.getByLabel('Keyword answer').check();
  await dialog.getByRole('button', { name: 'Generate quiz' }).click();

  await expect(dialog.getByText('Routing quiz · sample')).toBeVisible();
  await expect(dialog.getByText('Question 1 · Multiple choice')).toBeVisible();
  await expect(dialog.getByText('Question 2 · Keyword')).toBeVisible();
  await expect(dialog.getByText('Question 3 · Multiple choice')).toBeVisible();
});
