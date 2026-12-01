import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react/jsx-dev-runtime');

export const Fragment = runtime.Fragment;
export const jsxDEV = runtime.jsxDEV;
