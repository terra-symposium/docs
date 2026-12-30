/**
 * tests/authoring/browser/docs/accordion.spec.ts
 * Exercises Markdown accordions and nested editor content in the browser.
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

test('legacy accordion records migrate to Markdown in the editor', XL_VIEWPORT_TEST, async ({ page: p }) => {
  await openEditor(p, accordionFixture);
  await expect(p.locator('[data-block="accordion"]')).toHaveCount(0);
  const raw = p.locator('[data-docs-editor-block="Raw Markdown"]');
  await expect(raw).toBeVisible();
  await expect(raw).toContainText('===[First section]');
  await expect(raw).toContainText('Nested accordion explanation');
});
test('legacy accordion Markdown renders and toggles with an accessible accordion', XL_VIEWPORT_TEST, async ({ page: p }) => {
  await openEditor(p, accordionFixture, { readOnly: true });
  const trigger = p.getByRole('button', { name: 'First section' });
  await expect(trigger.locator('..')).toHaveClass(/my-0/);
  await expect(trigger.locator('..')).toHaveCSS('margin-block-start', '0px');
  await expect(trigger.locator('..')).toHaveCSS('margin-block-end', '0px');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(p.getByText('Nested accordion explanation', { exact: true })).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
