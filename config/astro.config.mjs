/**
 * config/astro.config.mjs
 * Configures the Docs Astro test site and its shared framework integrations.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { terraErrBoundaryIntegration as __terraErrBoundaryIntegration } from '@terra-symposium/boundaries/astro-integration';
import manifest from '../package.json' with { type: 'json' };
import { testHarnessRoutes } from '../tests/harnesses/integration.mjs';

// DATA
import { DOCS_VITE_OPTIMIZE_DEPS } from '.././dist/lib/lib/astro.js';
export default defineConfig({
  outDir: './dist/site/',
  devToolbar: { enabled: false },
  integrations: [
    __terraErrBoundaryIntegration(manifest.docs.errorReporting),
    react(),
    testHarnessRoutes(),
  ],
  vite: {
    // Linked local packages (notably the live Styling checkout) must resolve
    // React through this app. Otherwise Radix's portal providers load a second
    // React instance and fail during Astro SSR/hydration with invalid hooks.
    resolve: { dedupe: ['react', 'react-dom'] },
    optimizeDeps: { include: [...DOCS_VITE_OPTIMIZE_DEPS] },
  },
});
