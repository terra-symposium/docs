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
import * as hygiene from '@terra-symposium/hygiene/cli';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const cfgPath = fileURLToPath(new URL('../config/hygiene.json', import.meta.url));
const args = process.argv.slice(2);

if (typeof hygiene.runHygieneFromCfg === 'function') {
  await hygiene.runHygieneFromCfg(cfgPath, args);
} else if (typeof hygiene.runQualityFromCfg === 'function') {
  // Hygiene 3.0.2 exports the previous Quality API and command names.
  const cmdIndex = args.findIndex((arg, i) => !arg.startsWith('-') && args[i - 1] !== '--report-json');
  if (cmdIndex >= 0 && ['hygiene', 'hygiene:all', 'hygiene:baseline'].includes(args[cmdIndex])) {
    args[cmdIndex] = args[cmdIndex].replace(/^hygiene/, 'quality');
  }
  await hygiene.runQualityFromCfg(cfgPath, args);
} else {
  throw new TypeError('Unsupported @terra-symposium/hygiene CLI exports.');
}
