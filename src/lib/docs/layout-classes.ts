/**
 * src/lib/docs/layout-classes.ts
 * Shared utility fragments for recurring Docs layout patterns.
 */
// @terra-test-source docs.workspace.layout-classes.contract
export const DOCS_LAYOUT_CLASSES = {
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
  calloutSurface: 'my-0 flow-root',
  flowingCopy: 'flow copy',
  documentationTabs: 'mb-0 w-full justify-start gap-0 border-b border-primary-6',
} as const;
