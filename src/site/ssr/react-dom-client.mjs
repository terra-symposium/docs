/**
 * src/site/ssr/react-dom-client.mjs
 * Provides the React entry point used by the Docs site runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react-dom/client');

export default runtime;
export const { createRoot, hydrateRoot, version } = runtime;
