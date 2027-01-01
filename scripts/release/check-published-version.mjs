#!/usr/bin/env node
/**
 * scripts/release/check-published-version.mjs
 *
 * Check an exact package version through npm and fail closed for every response except its exact E404.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { spawnSync } from 'node:child_process';
import console from 'node:console';
import process from 'node:process';

const [packageName, version] = process.argv.slice(2);

if (!packageName || !version || process.argv.length !== 4) {
  console.error('Usage: node scripts/release/check-published-version.mjs <package> <version>');
  process.exit(2);
}

const specifier = `${packageName}@${version}`;
const result = spawnSync('npm', ['view', specifier, 'version', '--json', '--loglevel=error'], {
  encoding: 'utf8',
  maxBuffer: 1024 * 1024,
});

if (result.error) {
  console.error(`Could not check npm registry for ${specifier}: ${result.error.message}`);
  process.exit(1);
}

let response;

try {
  response = JSON.parse(result.stdout);
} catch {
  console.error(`npm returned invalid JSON while checking ${specifier}.`);
  process.exit(1);
}

if (result.status === 0) {
  if (response === version) {
    console.log('true');
    process.exit(0);
  }

  console.error(`npm returned an unexpected version for ${specifier}.`);
  process.exit(1);
}

const detail = response?.error;

if (result.status === 1 && result.signal === null && detail?.code === 'E404' && detail.summary === `No match found for version ${version}`) {
  console.log('false');
  process.exit(0);
}

console.error(`npm registry check failed for ${specifier}: ${detail?.code ?? 'unknown error'}`);
process.exit(1);
