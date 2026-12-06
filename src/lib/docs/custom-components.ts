/**
 * src/lib/docs/custom-components.ts
 * Maps supported Portable Text blocks to Docs editor and renderer components.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// TYPES
import type { DocsCustomBlock } from '../types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/**
 * Mutated in place by a host before the workspace renders.
 */
// @terra-test-source docs.workspace.custom-components.registry
export const components: DocsCustomBlock[] = [];
