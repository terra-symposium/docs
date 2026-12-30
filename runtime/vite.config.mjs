/**
 * runtime/vite.config.mjs
 * Configures Vite to deduplicate React and build the hosted Docs client.
 */

export default {
  esbuild: { jsx: 'automatic' },
  resolve: { dedupe: ['react', 'react-dom'] },
  build: { outDir: 'dist', emptyOutDir: true },
};
