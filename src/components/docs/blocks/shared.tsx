/**
 * src/components/docs/blocks/shared.tsx
 * Shared lazy editor boundary for nested Portable Text content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { lazy } from 'react';

// COMPONENTS
import { Suspense } from 'react';

// TYPES
import type { ComponentProps, JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Lazily loads the editor for nested Portable Text content.
 */
const LazyEditor = lazy(() =>
  import('../editor.js').then((module) => ({ default: module.ContentEditor })),
);

/**
 * Renders the lazy editor boundary for nested Portable Text content.
 *
 * @param editorCfg Props forwarded to the Docs content editor.
 *
 * @returns The editor inside a Suspense boundary.
 */
export function Editor(editorCfg: ComponentProps<typeof LazyEditor>): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LazyEditor {...editorCfg} />
    </Suspense>
  );
}
