/**
 * tests/harnesses/integration.mjs
 * Injects browser-test pages into the dedicated test-site Astro build.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { fileURLToPath } from 'node:url';

/*//////////////////////////////////////////////////
ROUTES
//////////////////////////////////////////////////*/

const HARNESS_ROUTES = [
  ['/state-harness/', 'state-harness.astro'],
  ['/editor-dom-harness/', 'editor-dom-harness.astro'],
  ['/editor-harness/', 'editor-harness.astro'],
  ['/datatable-harness/', 'datatable-harness.astro'],
  ['/datatable-filter-harness/', 'datatable-filter-harness.astro'],
  ['/datatable-save-harness/', 'save-controls-harness.astro'],
  ['/block-guidance-harness/', 'block-guidance-harness.astro'],
  ['/mdx-embed-harness/', 'mdx-embed-harness.astro'],
  ['/mdx-props-harness/', 'mdx-props-harness.astro'],
  ['/block-context-harness/', 'block-context-harness.astro'],
  ['/export-harness/', 'export-harness.astro'],
  ['/strict-local-workspace-harness/', 'strict-local-workspace-harness.astro'],
  ['/workspace-demo/', 'workspace-demo.astro'],
  ['/parity-demo/', 'parity-demo.astro'],
  ['/workspace-readonly/', 'workspace-readonly.astro'],
  ['/workspace-single-section/', 'workspace-single-section.astro'],
  ['/workspace-navigation-controls/', 'workspace-navigation-controls.astro'],
  ['/workspace-stable-demo/', 'workspace-stable-demo.astro'],
  ['/hue-first-paint/', 'hue-first-paint.astro'],
  ['/static-leaf-swap/[page]/', 'static-leaf-swap.astro'],
];

// hygiene-ignore single-use -- Keep the exported route list available to integration harness consumers.
/**
 * Registers test-only Astro pages without adding them to the application route tree.
 *
 * @returns An Astro integration that injects the fixture pages for the test-site build.
 */
export function testHarnessRoutes() {
  return {
    name: 'docs-test-harness-routes',
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        for (const [pattern, page] of HARNESS_ROUTES) {
          injectRoute({ pattern, entrypoint: fileURLToPath(new URL(`./${page}`, import.meta.url)) });
        }
      },
    },
  };
}
