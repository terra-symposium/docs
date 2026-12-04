/**
 * site/ssr/react-dom.mjs
 * Provides the React entry point used by the Docs site runtime.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react-dom');

export default runtime;
export const {
  createPortal,
  flushSync,
  preconnect,
  prefetchDNS,
  preload,
  preloadModule,
  preinit,
  preinitModule,
  requestFormReset,
  unstable_batchedUpdates,
  useFormState,
  useFormStatus,
  version,
} = runtime;
