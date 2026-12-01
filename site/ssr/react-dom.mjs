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
