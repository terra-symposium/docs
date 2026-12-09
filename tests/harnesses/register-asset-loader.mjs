/**
 * Registers the Vite asset URL loader for Node's unit-test workers.
 */

import { registerHooks } from 'node:module';

registerHooks(await import('./asset-url-loader.mjs'));
