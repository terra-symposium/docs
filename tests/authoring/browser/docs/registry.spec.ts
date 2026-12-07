/**
 * tests/authoring/browser/docs/registry.spec.ts
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';
import { openEditor } from '../../../harnesses/editor-support.js';

// TYPES
import type { Content } from '../../../harnesses/editor-support.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const XL_VIEWPORT_TEST = {
  tag: '@viewport:xl',
  annotation: {
    type: 'viewport-reason',
    description: 'The Docs insertion menu is checked in the desktop editor layout.',
  },
} as const;
const paragraph = [
  {
    _key: 'registry-paragraph',
    _type: 'block',
    style: 'normal',
    markDefs: [],
    children: [{ _key: 'registry-span', _type: 'span', marks: [], text: 'Start writing here.' }],
  },
] satisfies Content;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.authoring.editor.schema.enabled-blocks
// @terra-test-id docs.authoring.editor.plugin.block-node
// @terra-test-id docs.authoring.editor.plugin.render-block
// @terra-test-id docs.authoring.editor.change-listener.registry
// @terra-test-id docs.authoring.editor.plugin.enabled-filter
// @terra-test-id docs.authoring.editor.insertions.filter.default
// @terra-test-id docs.authoring.editor.insertions.render-items
// @terra-test-id docs.authoring.editor.insertions.select
// @terra-test-id docs.authoring.editor.insertions.choose
// @terra-test-id docs.authoring.editor.insertions.find
test(
  'default registry inserts code content and exposes every shared block',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, paragraph);
    await p.getByRole('button', { name: 'Insert content' }).click();
    const menu = p.getByRole('listbox');
    const blocks = menu.getByRole('group', { name: 'Block' });
    await expect(
      menu
        .getByRole('group', { name: 'Inline' })
        .getByRole('option', { name: 'Math', exact: true }),
    ).toBeVisible();
    for (const block of [
      'Math',
      'Code',
      'Receive value',
      'Nodes',
      'TypeScript docs',
      'Raw',
      'Table',
      'Callout',
      'Add attachment',
    ]) {
      await expect(blocks.getByRole('option', { name: block, exact: true })).toBeVisible();
    }
    for (const markdownOnly of ['Tabs', 'Accordion']) {
      await expect(blocks.getByRole('option', { name: markdownOnly, exact: true })).toHaveCount(0);
    }
    await blocks.getByRole('option', { name: 'Code', exact: true }).click();
    await expect(p.locator('[data-block="code"]')).toBeVisible();
    await expect
      .poll(async () =>
        JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]').some(
          (block: { _type?: string }) => block._type === 'code',
        ),
      )
      .toBe(true);
  },
);
// @terra-test-id docs.authoring.editor.unsupported-block
// @terra-test-id docs.authoring.editor.unsupported-inline
// @terra-test-id docs.authoring.editor.insertions.filter.disabled
test(
  'block opt-outs hide insertion controls, retain source, and keep attachment links available',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    const preservedCode = {
      _key: 'disabled-code',
      _type: 'code',
      language: 'json',
      value: '{"preserved":true}',
    };
    await openEditor(p, [preservedCode], {
      attachments: [{ name: 'Course notes.pdf', path: '/files/course-notes.pdf' }],
      blocks: { code: false, docImage: false, embed: false },
    });
    await expect(p.locator('[data-docs-unsupported-block="code"]')).toBeVisible();
    expect(
      JSON.parse(
        (await p.locator('[data-docs-unsupported-block="code"] pre').textContent()) ?? 'null',
      ),
    ).toEqual(preservedCode);
    expect(JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]')).toContainEqual(
      preservedCode,
    );
    await p.getByRole('button', { name: 'Insert content' }).click();
    const menu = p.getByRole('listbox');
    const blocks = menu.getByRole('group', { name: 'Block' });
    for (const hidden of ['Code', 'Receive value'])
      await expect(blocks.getByRole('option', { name: hidden, exact: true })).toHaveCount(0);
    for (const hidden of ['Image', 'Embed'])
      await expect(menu.getByRole('option', { name: hidden, exact: true })).toHaveCount(0);
    await blocks.getByRole('option', { name: 'Add attachment', exact: true }).click();
    const dialog = p.getByRole('dialog', { name: 'Add attachment' });
    await expect(dialog.getByRole('button', { name: 'Visual embed', exact: true })).toHaveCount(0);
    await dialog.getByRole('combobox', { name: 'Document attachment' }).click();
    await p.getByRole('option', { name: 'Course notes.pdf', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Visual embed', exact: true })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Insert text link', exact: true }).click();
    await expect
      .poll(async () =>
        JSON.stringify(JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]')),
      )
      .toContain('Course notes.pdf');
    await expect(p.getByTestId('editor-output')).toContainText('/files/course-notes.pdf');
  },
);

// @terra-test-id docs.authoring.editor.normalize.text-child
// @terra-test-id docs.authoring.editor.normalize.mark
// @terra-test-id docs.authoring.editor.normalize.restore-child
// @terra-test-id docs.authoring.editor.normalize.restore-mark
// @terra-test-id docs.authoring.editor.normalize.editor-block
// @terra-test-id docs.authoring.editor.normalize.editor-row
// @terra-test-id docs.authoring.editor.normalize.editor-cell
// @terra-test-id docs.authoring.editor.normalize.content-block
// @terra-test-id docs.authoring.editor.normalize.content-row
// @terra-test-id docs.authoring.editor.normalize.content-cell
// @terra-test-id docs.authoring.editor.normalize.member
// @terra-test-id docs.authoring.editor.normalize.preserved-member
// @terra-test-id docs.authoring.editor.normalize.nested-content
// @terra-test-id docs.authoring.editor.normalize.text-children
// @terra-test-id docs.authoring.editor.normalize.restore-children
// @terra-test-id docs.authoring.editor.normalize.to-editor
// @terra-test-id docs.authoring.editor.normalize.to-content
test('editor preserves legacy and unsupported source through normalization', async ({
  page: p,
}) => {
  const legacy = [
    {
      _key: 'legacy-block',
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: 'Legacy text',
    },
    {
      _key: 'marked-block',
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [
        { _key: 'code-span', _type: 'span', marks: ['code'], text: 'const value = 1' },
        { _key: 'unknown-inline', _type: 'photo', url: '/photo.png' },
      ],
    },
    {
      _key: 'nested-callout',
      _type: 'callout',
      content: [
        {
          _key: 'nested-block',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{ _key: 'nested-span', _type: 'span', marks: [], text: 'Nested' }],
        },
      ],
    },
    { _key: 'disabled-code', _type: 'code', language: 'json', value: '{"kept":true}' },
  ];
  await openEditor(p, legacy as Content, { blocks: { code: false } });
  const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
  expect(output[0].children[0].text).toBe('Legacy text');
  expect(output[1].children[0].marks).toContain('code');
  expect(output[1]!.children[1]!).toEqual(legacy[1]!.children![1]!);
  expect(output[2].content[0].children[0].text).toBe('Nested');
  expect(output).toContainEqual(legacy[3]);
});
// @terra-test-id docs.authoring.editor.change-listener.find-attachment
// @terra-test-id docs.authoring.editor.change-listener.embed-availability
// @terra-test-id docs.authoring.editor.attachment-picker.can-embed
// @terra-test-id docs.authoring.editor.attachment-picker.open-change
// @terra-test-id docs.authoring.editor.attachment-picker.options
test(
  'attachment picker enables visual embeds only for enabled block types',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, paragraph, {
      attachments: [
        { name: 'Course notes.pdf', path: '/files/course-notes.pdf' },
        { name: 'Class diagram.png', path: '/files/class-diagram.png' },
      ],
      blocks: { docImage: false },
    });
    await p.getByRole('button', { name: 'Insert content' }).click();
    await p
      .getByRole('listbox')
      .getByRole('group', { name: 'Block' })
      .getByRole('option', { name: 'Add attachment', exact: true })
      .click();
    const dialog = p.getByRole('dialog', { name: 'Add attachment' });
    await dialog.getByRole('combobox', { name: 'Document attachment' }).click();
    await p.getByRole('option', { name: 'Course notes.pdf', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Visual embed', exact: true })).toBeVisible();
    await dialog.getByRole('combobox', { name: 'Document attachment' }).click();
    await p.getByRole('option', { name: 'Class diagram.png', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Visual embed', exact: true })).toHaveCount(0);
    await expect(
      dialog.getByRole('button', { name: 'Insert text link', exact: true }),
    ).toBeVisible();
  },
);
// @terra-test-id docs.authoring.editor.attachment-picker.set-embed
// @terra-test-id docs.authoring.editor.attachment-picker.set-link
// @terra-test-id docs.authoring.editor.attachment-picker.insert
test(
  'attachment picker inserts a visual image and a text link from selected files',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, paragraph, {
      attachments: [
        { name: 'Course notes.pdf', path: '/files/course-notes.pdf' },
        { name: 'Class diagram.png', path: '/files/class-diagram.png' },
      ],
    });
    await p.getByRole('button', { name: 'Insert content' }).click();
    await p.getByRole('option', { name: 'Add attachment', exact: true }).click();
    const dialog = p.getByRole('dialog', { name: 'Add attachment' });
    await dialog.getByRole('combobox', { name: 'Document attachment' }).click();
    await p.getByRole('option', { name: 'Class diagram.png', exact: true }).click();
    await dialog.getByRole('button', { name: 'Visual embed', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Visual embed' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await dialog.getByRole('button', { name: 'Insert visual attachment' }).click();
    await expect
      .poll(async () => {
        const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return output.some(
          (block: { _type?: string; url?: string }) =>
            block._type === 'docImage' && block.url === '/files/class-diagram.png',
        );
      })
      .toBe(true);

    await p.getByRole('button', { name: 'Insert content' }).click();
    await p.getByRole('option', { name: 'Add attachment', exact: true }).click();
    const linkDialog = p.getByRole('dialog', { name: 'Add attachment' });
    await linkDialog.getByRole('combobox', { name: 'Document attachment' }).click();
    await p.getByRole('option', { name: 'Course notes.pdf', exact: true }).click();
    await linkDialog.getByRole('button', { name: 'Text link', exact: true }).click();
    await linkDialog.getByRole('button', { name: 'Insert text link', exact: true }).click();
    await expect
      .poll(async () => p.getByTestId('editor-output').textContent())
      .toContain('/files/course-notes.pdf');
  },
);
// @terra-test-id docs.authoring.editor.plugin.inline-math
// @terra-test-id docs.authoring.editor.insert-inline-math
// @terra-test-id docs.authoring.editor.build-inline-math
test(
  'inline Math insertion adds a formula to the selected paragraph',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, paragraph);
    await p.getByRole('button', { name: 'Insert content' }).click();
    await p.getByRole('group', { name: 'Inline' }).getByRole('option', { name: 'Math' }).click();
    await expect
      .poll(async () => {
        const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return output[0]?.children?.some(
          (child: { _type?: string; code?: string; inline?: boolean }) =>
            child._type === 'math' && child.code === 'E = mc^2' && child.inline === true,
        );
      })
      .toBe(true);
  },
);
// @terra-test-id docs.authoring.editor.insertions.select-received
// @terra-test-id docs.authoring.editor.insertions.choose-received
// @terra-test-id docs.authoring.editor.received-value.open-change
// @terra-test-id docs.authoring.editor.received-value.input
// @terra-test-id docs.authoring.editor.received-value.cancel
// @terra-test-id docs.authoring.editor.received-value.insert
test(
  'Receive value adds a source-backed code block and clears a cancelled endpoint',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, paragraph);
    await p.getByRole('button', { name: 'Insert content' }).click();
    await p.getByRole('option', { name: 'Receive value', exact: true }).click();
    const dialog = p.getByRole('dialog', { name: 'Receive value' });
    const endpoint = dialog.getByRole('textbox', { name: 'API endpoint' });
    await endpoint.fill('/api/docs?action=discarded');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await p.getByRole('button', { name: 'Insert content' }).click();
    await p.getByRole('option', { name: 'Receive value', exact: true }).click();
    const reopened = p.getByRole('dialog', { name: 'Receive value' });
    await expect(reopened.getByRole('textbox', { name: 'API endpoint' })).toHaveValue('');
    await reopened.getByRole('textbox', { name: 'API endpoint' }).fill('/api/docs?action=summary');
    await reopened.getByRole('button', { name: 'Receive value' }).click();
    await expect
      .poll(async () => {
        const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return output.some(
          (block: { _type?: string; language?: string; source?: string }) =>
            block._type === 'code' &&
            block.language === 'json' &&
            block.source === '/api/docs?action=summary',
        );
      })
      .toBe(true);
  },
);
// @terra-test-id docs.authoring.editor.renderer.quiz
test(
  'editor registry renders a quiz block in its editor wrapper',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, [{ _key: 'quiz-block', _type: 'quiz' }]);
    const quiz = p.locator('[data-docs-editor-block="Quiz generator"]');
    await expect(quiz).toBeVisible();
    await expect(quiz).toContainText(
      'Quiz generation is available when configured by this Docs host.',
    );
  },
);
