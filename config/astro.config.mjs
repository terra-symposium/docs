/**
 * config/astro.config.mjs
 * Configures the Docs Astro test site and its shared framework integrations.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import react from '@astrojs/react';
import { terraErrBoundaryIntegration } from '@terra-symposium/boundaries/astro-integration';
import { defineConfig } from 'astro/config';
import { testHarnessRoutes } from '../tests/harnesses/integration.mjs';

// DATA
import { DOCS_VITE_OPTIMIZE_DEPS } from '.././dist/lib/lib/astro.js';
export default defineConfig({
  outDir: './dist/site/',
  devToolbar: { enabled: false },
  integrations: [terraErrBoundaryIntegration(), react(), testHarnessRoutes()],
  vite: {
    // Linked local packages (notably the live Styling checkout) must resolve
    // React through this app. Otherwise Radix's portal providers load a second
    // React instance and fail during Astro SSR/hydration with invalid hooks.
    resolve: { dedupe: ['react', 'react-dom'] },
    optimizeDeps: { force: true, include: [...DOCS_VITE_OPTIMIZE_DEPS] },
  },
});
