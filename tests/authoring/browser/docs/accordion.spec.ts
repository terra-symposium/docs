/**
 * tests/authoring/browser/docs/accordion.spec.ts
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
    description: 'The accordion interaction is checked in the desktop editor layout.',
  },
} as const;
const accordionFixture = [
  {
    _key: 'accordion-under-test',
    _type: 'accordion',
    items: [
      {
        _key: 'first-section',
        _type: 'item',
        title: 'First section',
        content: [
          {
            _key: 'first-paragraph',
            _type: 'block',
            style: 'normal',
            markDefs: [],
            children: [
              {
                _key: 'first-span',
                _type: 'span',
                marks: [],
                text: 'Nested accordion explanation',
              },
            ],
          },
        ],
      },
    ],
  },
] satisfies Content;

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test(
  'legacy accordion records migrate to Markdown in the editor',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, accordionFixture);
    await expect(p.locator('[data-block="accordion"]')).toHaveCount(0);
    const raw = p.locator('[data-docs-editor-block="Raw Markdown"]');
    await expect(raw).toBeVisible();
    await expect(raw).toContainText('===[First section]');
    await expect(raw).toContainText('Nested accordion explanation');
  },
);
test(
  'legacy accordion Markdown renders and toggles with a native disclosure',
  XL_VIEWPORT_TEST,
  async ({ page: p }) => {
    await openEditor(p, accordionFixture, { readOnly: true });
    const disclosure = p.locator('details.docs-markdown-accordion');
    const trigger = disclosure.locator('summary');
    await expect(disclosure).not.toHaveAttribute('open', '');
    await expect(trigger).toHaveText(/First section/);
    await trigger.click();
    await expect(
      disclosure.getByText('Nested accordion explanation', { exact: true }),
    ).toBeVisible();
    await expect(disclosure).toHaveAttribute('open', '');
    await trigger.click();
    await expect(disclosure).not.toHaveAttribute('open', '');
  },
);
