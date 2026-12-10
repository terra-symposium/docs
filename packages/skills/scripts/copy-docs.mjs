/**
 * packages/skills/scripts/copy-docs.mjs
 * Copies the package usage guide into the distributable skill documentation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const tgt = resolve(import.meta.dirname, '../dist/docs/authoring.md');
await mkdir(dirname(tgt), { recursive: true });
await copyFile(resolve(import.meta.dirname, '../../../docs/1-developer/6-maintenance/1-skill-authoring.mdx'), tgt);
