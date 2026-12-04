/**
 * site/ssr/react-compiler-runtime.mjs
 * Provides the React entry point used by the Docs site runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react/compiler-runtime');

export const c = runtime.c;
