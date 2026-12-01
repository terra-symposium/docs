import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react-dom/client');

export default runtime;
export const { createRoot, hydrateRoot, version } = runtime;
