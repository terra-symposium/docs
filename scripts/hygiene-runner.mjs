/**
 * scripts/hygiene-runner.mjs
 * Loads the repository hygiene configuration for Hygiene.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { runHygieneFromCfg } from '@terra-symposium/hygiene/cli';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

await runHygieneFromCfg(fileURLToPath(new URL('../config/hygiene.json', import.meta.url)), process.argv.slice(2));
