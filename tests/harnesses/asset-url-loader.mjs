/**
 * tests/harnesses/asset-url-loader.mjs
 * Maps Vite-style asset URL imports to data URLs in Node test workers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { readFileSync } from 'node:fs';

/**
 * Translates a Vite asset URL import into a Node-loadable ES module with a data URL export.
 *
 * @param specifier Requested module specifier.
 * @param ctx Node resolver context containing the importing module URL.
 * @param nextRes Default resolution hook used for ordinary module imports.
 *
 * @return Native resolver result or a generated asset module URL.
 */
export function resolve(specifier, ctx, nextRes) {
  if (!specifier.includes('?url')) return nextRes(specifier, ctx);

  const srcPath = new URL(specifier.split('?')[0], ctx.parentURL);
  return {
    url: `data:text/javascript;base64,${Buffer.from(
      `export default ${JSON.stringify(
        `data:${
          new Map([
            ['.gif', 'image/gif'],
            ['.jpg', 'image/jpeg'],
            ['.jpeg', 'image/jpeg'],
            ['.png', 'image/png'],
            ['.svg', 'image/svg+xml'],
            ['.webp', 'image/webp'],
          ]).get(srcPath.pathname.match(/\.[^.]+$/u)?.[0]?.toLowerCase()) ?? 'application/octet-stream'
        };base64,${readFileSync(srcPath).toString('base64')}`,
      )};`,
    ).toString('base64')}`,
    shortCircuit: true,
  };
}
