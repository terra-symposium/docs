#!/usr/bin/env node
/**
 * scripts/hygiene.mjs
 * Runs repository Hygiene with its pinned Python toolchain.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const result = spawnSync(
  'uv',
  [
    'run',
    '--with-requirements',
    fileURLToPath(new URL('../config/python-hygiene-requirements.txt', import.meta.url)),
    '--',
    'node',
    fileURLToPath(new URL('./hygiene-runner.mjs', import.meta.url)),
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
