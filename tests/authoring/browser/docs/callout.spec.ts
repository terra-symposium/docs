/**
 * tests/authoring/browser/docs/callout.spec.ts
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { docsValToMd, mdToDocsVal } from '../../../../dist/lib/lib/docs/markdown-model.js';
import { expect, test } from '@playwright/test';
import { openEditor } from '../../../harnesses/editor-support.js';

// TYPES
import type { Content } from '../../../harnesses/editor-support.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const calloutFixture = [
  {
    _key: 'callout-under-test',
    _type: 'callout',
    kind: 'example',
    title: 'Original example',
    content: [
      {
        _key: 'callout-paragraph',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{ _key: 'callout-text', _type: 'span', marks: [], text: 'Nested explanation' }],
      },
    ],
  },
] satisfies Content;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe(
  'callout.spec editor',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'Callout editor controls use one canonical desktop width.',
    },
  },
  () => {
    // @terra-test-id docs.authoring.callout.edit
    test('callout.spec: Render content and emit title edits', async ({ page: p }) => {
      await openEditor(p, calloutFixture);
      const callout = p.locator('[data-block="callout"]');
      await expect(callout).toHaveAttribute('data-docs-aside', 'example');
      await expect(callout).toContainText('Nested explanation');
      await callout.getByRole('textbox', { name: 'Callout title' }).fill('Updated example');
      await expect
        .poll(
          async () =>
            JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]')[0]?.title,
        )
        .toBe('Updated example');
      await expect(callout).toContainText('Nested explanation');
    });
    // @terra-test-id docs.authoring.editor.lazy-nested-editor
    // @terra-test-id docs.authoring.editor.change-listener.nested-sync
    // @terra-test-id docs.authoring.callout.edit-content
    test('callout.spec: Emit nested content edits', async ({ page: p }) => {
      await openEditor(p, calloutFixture);
      await p
        .locator('[data-block="callout"]')
        .getByRole('textbox', { name: 'Document editor' })
        .click();
      await p.keyboard.press('End');
      await p.keyboard.type(' updated');
      await expect
        .poll(
          async () =>
            JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]')[0]
              ?.content?.[0]?.children?.[0]?.text,
        )
        .toBe('Nested explanation updated');
    });
    test('callout.spec: Imported directives retain rich body while edited content serializes', async ({
      page: p,
    }) => {
      await openEditor(p, mdToDocsVal(':::warning[Check this]\nReview **the source**.\n:::'));
      const callout = p.locator('[data-block="callout"]');
      await expect(callout).toContainText('Review the source.');
      await callout.getByRole('textbox', { name: 'Document editor' }).click();
      await p.keyboard.press('End');
      await p.keyboard.type(' updated');
      await expect
        .poll(async () =>
          JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]')[0]
            ?.content?.[0]?.children?.map((child: { text?: string }) => child.text ?? '')
            .join(''),
        )
        .toContain('Review the source. updated');
      const saved = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
      expect(saved[0].markdown).toBe('');
      expect(docsValToMd(saved as never)).toContain(':::warning[Check this]');
      expect(docsValToMd(saved as never)).toContain('Review **the source**. updated');
    });
  },
);
