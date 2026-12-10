/**
 * src/site/ssr/react-jsx-dev-runtime.mjs
 * Provides the React entry point used by the Docs site runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react/jsx-dev-runtime');

export const Fragment = runtime.Fragment;
export const jsxDEV = runtime.jsxDEV;
