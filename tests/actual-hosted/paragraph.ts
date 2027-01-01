/**
 * tests/actual-hosted/paragraph.ts
 * Shared keyboard setup for real hosted toolbar scenarios.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect } from '@playwright/test';

// TYPES
import type { Locator } from '@playwright/test';

/**
 * Verify the browser caret is at the end of the final paragraph before splitting it.
 *
 * @param editor Top-level editable document.
 * @param text Standalone marker for this scenario.
 *
 * @return Completion after verifying the new paragraph.
 */
export async function appendParagraph(editor: Locator, text: string) {
  const paragraphs = editor.locator('[data-style="normal"] > p');
  const last = paragraphs.last();
  const count = await paragraphs.count();
  expect(count).toBeGreaterThan(0);
  // The authored page may end with a heading or table. Click the last line of the paragraph itself.
  await last.click({ position: await last.evaluate((p) => ({ x: 2, y: p.clientHeight - 2 })) });
  await editor.press('End');
  await expect
    .poll(() =>
      last.evaluate(async (p) => {
        // Let Chromium dispatch the keyboard selection change before checking the resulting range.
        await new Promise(requestAnimationFrame);
        const selection = window.getSelection();
        if (!selection?.isCollapsed || !selection.rangeCount || !p.contains(selection.anchorNode)) return false;
        const tail = selection.getRangeAt(0).cloneRange();
        tail.setEnd(p, p.childNodes.length);
        return tail.toString() === '';
      }),
    )
    .toBe(true);
  await editor.press('Enter');
  await expect(paragraphs).toHaveCount(count + 1);
  await expect(last.locator('[data-pt-zero-width]')).toHaveCount(1);
  await expect.poll(() => last.evaluate((p) => p.contains(window.getSelection()?.anchorNode ?? null))).toBe(true);
  await editor.page().keyboard.insertText(text);
  await expect(last).toHaveText(text);
  await expect
    .poll(() =>
      last.evaluate((p) => {
        const selection = window.getSelection();
        if (!selection?.isCollapsed || !selection.rangeCount || !p.contains(selection.anchorNode)) return null;
        const prefix = selection.getRangeAt(0).cloneRange();
        prefix.setStart(p, 0);
        return prefix.toString();
      }),
    )
    .toBe(text);
}
