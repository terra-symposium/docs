/**
 * src/components/docs/blocks/shared.tsx
 * Shared lazy editor boundary for nested Portable Text content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import { lazy, Suspense, type ComponentProps, type JSX } from 'react';

/**
 * Lazily loads the editor for nested Portable Text content.
 */
const LazyEditor = lazy(() =>
  import('../editor.js').then((module) => ({ default: module.ContentEditor })),
);

/**
 * Renders the lazy editor boundary for nested Portable Text content.
 *
 * @param editorConfig Props forwarded to the Docs content editor.
 *
 * @returns The editor inside a Suspense boundary.
 */
export function Editor(editorConfig: ComponentProps<typeof LazyEditor>): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LazyEditor {...editorConfig} />
    </Suspense>
  );
}
