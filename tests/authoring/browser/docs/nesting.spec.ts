/**
 * tests/authoring/browser/docs/nesting.spec.ts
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
    description: 'Root and nested editor insertion controls use the desktop editor layout.',
  },
} as const;
const textFixture = [
  {
    _key: 'paragraph',
    _type: 'block',
    style: 'normal',
    markDefs: [],
    children: [{ _key: 'paragraph-text', _type: 'span', marks: [], text: 'Editor text' }],
  },
] satisfies Content;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.authoring.editor.change-listener.root-toolbar
test(
  'root editor offers portable blocks without structured tabs or accordions',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, textFixture, { toolbar: true });
    await p
      .getByRole('toolbar', { name: 'Editor controls' })
      .getByRole('button', { name: 'Insert content' })
      .click();
    const blocks = p.getByRole('listbox').getByRole('group', { name: 'Block' });
    for (const type of ['Tabs', 'Accordion']) {
      await expect(blocks.getByRole('option', { name: type, exact: true })).toHaveCount(0);
    }
    await expect(blocks.getByRole('option', { name: 'Callout', exact: true })).toBeVisible();
    await blocks.getByRole('option', { name: 'Table', exact: true }).click();
    await expect(p.locator('[data-block="table"]')).toBeVisible();
    await expect
      .poll(async () =>
        JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]').some(
          (block: { _type?: string }) => block._type === 'table',
        ),
      )
      .toBe(true);
  },
);
// @terra-test-id docs.authoring.editor.render-text-style
// @terra-test-id docs.authoring.editor.content-text-block
// @terra-test-id docs.authoring.editor.render-decorator
// @terra-test-id docs.authoring.editor.render-style
// @terra-test-id docs.authoring.editor.change-listener.change-style
// @terra-test-id docs.authoring.editor.change-style.options
// @terra-test-id docs.authoring.editor.format-buttons
// @terra-test-id docs.authoring.editor.toggle-decorator
// @terra-test-id docs.authoring.editor.send-decorator
// @terra-test-id docs.authoring.editor.insert-link
// @terra-test-id docs.authoring.editor.prompt-link
// @terra-test-id docs.authoring.editor.toolbar-button
test(
  'root editor applies a selected block style to its current paragraph',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, textFixture, { toolbar: true });
    const textEditor = p.getByRole('textbox', { name: 'Document editor' });
    await textEditor.click();
    await p.keyboard.press('ControlOrMeta+End');
    await p.getByRole('combobox', { name: 'Block type' }).click();
    await p.getByRole('option', { name: 'Heading 2', exact: true }).click();
    await expect
      .poll(async () => {
        const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return output[0]?.style;
      })
      .toBe('h2');
    await textEditor.click();
    await p.keyboard.press('ControlOrMeta+A');
    await p.getByRole('button', { name: 'Bold' }).click();
    await expect
      .poll(
        async () => {
          const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
          return output[0]?.children?.[0]?.marks;
        },
        { timeout: 15_000 },
      )
      .toContain('strong');
    p.once('dialog', (dialog) => dialog.accept('https://example.test/link'));
    await p.getByRole('button', { name: 'Link' }).click();
    await expect
      .poll(async () => {
        const output = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return output[0]?.markDefs?.some(
          (mark: { href?: string }) => mark.href === 'https://example.test/link',
        );
      })
      .toBe(true);
  },
);
// @terra-test-id docs.authoring.editor.insertions.filter.nested
test(
  'nested editor hides recursive blocks but keeps portable tables available',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, textFixture, { nested: true, toolbar: true });
    await p
      .getByRole('toolbar', { name: 'Editor controls' })
      .getByRole('button', { name: 'Insert content' })
      .click();
    const blocks = p.getByRole('listbox').getByRole('group', { name: 'Block' });
    for (const type of ['Tabs', 'Accordion', 'Callout']) {
      await expect(blocks.getByRole('option', { name: type, exact: true })).toHaveCount(0);
    }
    await expect(blocks.getByRole('option', { name: 'Table', exact: true })).toBeVisible();
  },
);

// @terra-test-id docs.authoring.editor.valid-nesting
// @terra-test-id docs.authoring.editor.valid-nesting.rejection-count
test(
  'nested callouts report validation and retain the source content',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, [
      {
        _key: 'outer-callout',
        _type: 'callout',
        content: [
          {
            _key: 'inner-callout',
            _type: 'callout',
            content: [
              {
                _key: 'nested-paragraph',
                _type: 'block',
                style: 'normal',
                markDefs: [],
                children: [{ _key: 'nested-text', _type: 'span', marks: [], text: 'Nested text' }],
              },
            ],
          },
        ],
      },
    ]);
    await expect(p.getByRole('alert')).toContainText('cannot be nested');
    await expect(p.getByTestId('editor-output')).toContainText('Nested text');
  },
);

// @terra-test-id docs.authoring.editor.render-list-item
// @terra-test-id docs.authoring.editor.ordered-list-item
// @terra-test-id docs.authoring.editor.ordered-list-item.find-index
test('numbered list items continue their counter across adjacent items', async ({ page: p }) => {
  await openEditor(p, [
    {
      _key: 'first-number',
      _type: 'block',
      style: 'normal',
      listItem: 'number',
      level: 1,
      markDefs: [],
      children: [{ _key: 'first-span', _type: 'span', marks: [], text: 'First' }],
    },
    {
      _key: 'second-number',
      _type: 'block',
      style: 'normal',
      listItem: 'number',
      level: 1,
      markDefs: [],
      children: [{ _key: 'second-span', _type: 'span', marks: [], text: 'Second' }],
    },
  ]);
  await expect(p.locator('ol[data-docs-list-level="1"]')).toHaveCount(2);
  await expect(p.locator('ol[data-docs-list-level="1"]').nth(0)).toHaveAttribute('start', '1');
  await expect(p.locator('ol[data-docs-list-level="1"]').nth(1)).toHaveAttribute('start', '2');
});

// @terra-test-id docs.authoring.editor.render-annotation
// @terra-test-id docs.authoring.editor.render-block
test('read-only editor renders only safe annotation protocols', async ({ page: p }) => {
  await openEditor(
    p,
    [
      {
        _key: 'links',
        _type: 'block',
        style: 'normal',
        markDefs: [
          { _key: 'safe-link', _type: 'link', href: 'https://example.test/path' },
          { _key: 'unsafe-link', _type: 'link', href: 'javascript:alert(1)' },
        ],
        children: [
          { _key: 'safe-span', _type: 'span', marks: ['safe-link'], text: 'Safe' },
          { _key: 'unsafe-span', _type: 'span', marks: ['unsafe-link'], text: 'Unsafe' },
        ],
      },
    ],
    { readOnly: true },
  );
  await expect(p.getByRole('link', { name: 'Safe' })).toHaveAttribute(
    'href',
    'https://example.test/path',
  );
  await expect(p.getByText('Unsafe')).not.toHaveAttribute('href');
});
test(
  'canonical migrated table content renders, edits, and reloads without legacy nesting',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(
      p,
      [
        {
          _key: 'before-table',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            { _key: 'before-text', _type: 'span', marks: ['strong'], text: 'Before table' },
          ],
        },
        {
          _key: 'migrated-table',
          _type: 'table',
          header: 'Migrated table',
          rows: [
            {
              _key: 'heading-row',
              _type: 'row',
              cells: [
                {
                  _key: 'heading-cell',
                  _type: 'cell',
                  content: [
                    {
                      _key: 'heading-block',
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        { _key: 'heading-text', _type: 'span', marks: [], text: 'Column' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              _key: 'value-row',
              _type: 'row',
              cells: [
                {
                  _key: 'value-cell',
                  _type: 'cell',
                  content: [
                    {
                      _key: 'value-block',
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        { _key: 'value-text', _type: 'span', marks: [], text: 'Original value' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          _key: 'after-table',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{ _key: 'after-text', _type: 'span', marks: [], text: 'After table' }],
        },
      ] satisfies Content,
      { persistKey: 'docs-migrated-table' },
    );
    await expect(p.locator('[data-block="table"]')).toBeVisible();
    await expect(p.getByText('Before table', { exact: true })).toBeVisible();
    await expect(p.getByText('After table', { exact: true })).toBeVisible();
    await expect(p.getByText('Original value', { exact: true })).toBeVisible();
    await p.getByRole('textbox', { name: 'Table cell 2, 1' }).fill('Updated value');
    await expect
      .poll(async () => {
        const content = JSON.parse((await p.getByTestId('editor-output').textContent()) ?? '[]');
        return {
          blockTypes: content.map((block: { _type?: string }) => block._type),
          value: content[1]?.rows?.[1]?.cells?.[0]?.content?.[0]?.children?.[0]?.text,
        };
      })
      .toEqual({ blockTypes: ['block', 'table', 'block'], value: 'Updated value' });
    await p.reload();
    await expect(p.locator('[data-block="table"]')).toBeVisible();
    await expect(p.getByText('Before table', { exact: true })).toBeVisible();
    await expect(p.getByText('After table', { exact: true })).toBeVisible();
    await expect(p.getByRole('textbox', { name: 'Table cell 2, 1' })).toHaveValue('Updated value');
  },
);
test(
  'legacy groups become Markdown and cannot be reinserted as structured blocks',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, [
      {
        _key: 'accordion',
        _type: 'accordion',
        items: [
          {
            _key: 'item',
            _type: 'item',
            title: 'Section',
            content: [
              {
                _key: 'nested-text',
                _type: 'block',
                style: 'normal',
                markDefs: [],
                children: [{ _key: 'nested-span', _type: 'span', text: 'Nested text', marks: [] }],
              },
            ],
          },
        ],
      } satisfies Content[number],
    ]);
    await expect(p.locator('[data-block="accordion"]')).toHaveCount(0);
    await expect(p.locator('[data-docs-editor-block="Raw Markdown"]')).toContainText(
      '===[Section]',
    );
    await p.getByRole('button', { name: 'Insert content' }).click();
    for (const label of ['Tabs', 'Accordion']) {
      await expect(
        p.getByRole('listbox').getByRole('option', { name: label, exact: true }),
      ).toHaveCount(0);
    }
  },
);
