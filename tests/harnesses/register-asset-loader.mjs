/**
 * tests/harnesses/register-asset-loader.mjs
 * Registers the Vite asset URL loader for Node's unit-test workers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { registerHooks } from 'node:module';

registerHooks(await import('./asset-url-loader.mjs'));
