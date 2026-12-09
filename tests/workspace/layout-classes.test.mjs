import assert from 'node:assert/strict';
import test from 'node:test';
import { DOCS_LAYOUT_CLASSES } from '../../dist/lib/lib/docs/layout-classes.js';

// @terra-test-id docs.workspace.layout-classes.contract
test('workspace layout classes keep shared controls aligned and scroll regions constrained', () => {
  assert.deepEqual(DOCS_LAYOUT_CLASSES, {
    compactRow: 'flex items-center gap-1',
    controlRow: 'flex gap-2',
    column: 'flex flex-col',
    dialogActions: 'flex justify-end gap-2',
    iconBeforeLabel: 'mr-2 size-4',
    spacedStack: 'flex flex-col gap-4',
    controlTitle: 'text-sm font-medium',
    flexScrollArea: 'min-h-0 flex-1 overflow-y-auto',
    resetList: 'm-0 list-none p-0',
    pageTheme: 'theme-scope min-h-screen bg-primary-1 text-primary-12',
  });
});
