import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react/compiler-runtime');

export const c = runtime.c;
