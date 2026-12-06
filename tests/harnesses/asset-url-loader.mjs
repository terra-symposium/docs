/**
 * tests/harnesses/asset-url-loader.mjs
 * Maps Vite-style asset URL imports to data URLs in Node test workers.
 */

import { readFileSync } from 'node:fs';

const mimeTypes = new Map([
  ['.gif', 'image/gif'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
]);

export function resolve(specifier, context, nextResolve) {
  if (!specifier.includes('?url')) return nextResolve(specifier, context);

  const sourcePath = new URL(specifier.split('?')[0], context.parentURL);
  const bytes = readFileSync(sourcePath);
  const extension = sourcePath.pathname.match(/\.[^.]+$/u)?.[0]?.toLowerCase();
  const mime = mimeTypes.get(extension) ?? 'application/octet-stream';
  const value = `data:${mime};base64,${bytes.toString('base64')}`;
  const moduleSource = `export default ${JSON.stringify(value)};`;
  return {
    url: `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`,
    shortCircuit: true,
  };
}
