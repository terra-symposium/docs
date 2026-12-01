/**
 * astro.config.mjs
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { terraErrorBoundaryIntegration } from '@terra-symposium/boundaries/astro-integration';

const noStore = server => {
	server.middlewares.use((_request, response, next) => {
		response.setHeader('Cache-Control', 'no-store');
		next();
	});
};

export default defineConfig({
	outDir: './dist/site/',
	vite: {
		resolve: { alias: [{ find: /^@terra-symposium\/docs$/, replacement: fileURLToPath(new URL('../src/lib/index.ts', import.meta.url)) }] },
		plugins: [{ name: 'docs-no-store', configureServer: noStore, configurePreviewServer: noStore }],
	},
	devToolbar: { enabled: false },
	integrations: [react(), terraErrorBoundaryIntegration()],
});
