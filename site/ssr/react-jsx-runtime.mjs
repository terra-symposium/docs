import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react/jsx-runtime');

export const Fragment = runtime.Fragment;
export const jsx = runtime.jsx;
export const jsxs = runtime.jsxs;
