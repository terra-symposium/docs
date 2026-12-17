/**
 * src/site/src/components/DocsSiteIsland.tsx
 * Connects the static site shell to interactive Docs workspace controls.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { Button } from '@terra-symposium/styling/ui';
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { DocsWorkspace } from '../../../../dist/lib/components/workspace/index.js';
import { DocsSiteSearch } from './DocsSiteSearch.js';

// TYPES
import type { ComponentProps } from 'react';
import type { DocsStaticWorkspace } from '../../../components/workspace/static.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const DOCS_SITE_COMPS = {
  Workspace: DocsWorkspace,
  Search: DocsSiteSearch,
};

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Keeps Docs workspace and search rendering failures inside a visible, recoverable page boundary.
 *
 * @param searchBase Base URL used to fetch the generated search index.
 * @param workspaceProps Props forwarded to the static documentation workspace.
 *
 * @return The lazy Docs workspace and search dialog inside a recoverable error boundary.
 */
// @terra-test-source docs.site.island.compose
export function DocsSiteIsland({
  searchBase = '/',
  ...workspaceProps
}: ComponentProps<typeof DocsStaticWorkspace> & {
  searchBase?: string;
}) {
  return (
    <ErrBoundary
      name="Docs site"
      onError={
        // @terra-test-source docs.site.island.report-error
        (e, r) => console.error(`[${r.name}]`, e, r.componentStack)
      }
      fallback={
        // @terra-test-source docs.site.island.fallback
        () => (
          <main aria-labelledby="docs-site-error-title" className="mx-auto my-12 max-w-2xl p-6" role="alert">
            <h1 id="docs-site-error-title">Documentation could not load</h1>
            <p>The Docs interface encountered a rendering error. The rest of this page remains available.</p>
            <Button
              variant="outline"
              onClick={
                // @terra-test-source docs.site.island.reload
                () => window.location.reload()
              }
            >
              Reload Docs
            </Button>
          </main>
        )
      }
    >
      <DOCS_SITE_COMPS.Workspace variant="static" {...workspaceProps} />
      <DOCS_SITE_COMPS.Search base={searchBase} />
    </ErrBoundary>
  );
}
