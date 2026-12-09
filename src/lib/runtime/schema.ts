/**
 * src/lib/runtime/schema.ts
 * Runtime block schema data and guards shared by the Docs renderers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// TYPES
import type { DocBody } from '../types.js';

/*//////////////////////////////////////////////////
SCHEMAS
//////////////////////////////////////////////////*/

export const DOCS_BLOCK_SCHEMAS = {
  accordion: { fields: [{ name: 'items', type: 'array' }] },
  tabs: { fields: [{ name: 'items', type: 'array' }] },
  table: { fields: [{ name: 'rows', type: 'array' }] },
  callout: {
    fields: [
      { name: 'kind', type: 'string' },
      { name: 'content', type: 'array' },
    ],
  },
  code: { fields: [{ name: 'value', type: 'string' }] },
  docImage: { fields: [{ name: 'url', type: 'string' }] },
  embed: { fields: [{ name: 'src', type: 'string' }] },
  math: { fields: [{ name: 'code', type: 'string' }] },
  nodes: { fields: [{ name: 'nodes', type: 'array' }] },
  quiz: { fields: [{ name: 'markdown', type: 'string' }] },
  raw: { fields: [{ name: 'markdown', type: 'string' }] },
  tsDocs: { fields: [{ name: 'scope', type: 'string' }] },
} satisfies Record<string, { fields: Array<{ name: string; type: string }> }>;

// hygiene-ignore single-use -- This exported block type list is a runtime contract used to classify problem blocks.
export const PROBLEM_BLOCK_TYPES = [
  'hint',
  'headline',
  'nodes',
  'entity',
  'definition',
  'countryReference',
  'notes',
  'photo',
  'audio',
  'video',
  'choicesReference',
  'question',
  'prompts',
  'timer',
  'table',
  'map',
  'tabs',
  'accordion',
] as const;

/*//////////////////////////////////////////////////
GUARDS
//////////////////////////////////////////////////*/

/**
 * Checks that a value is an array of block-shaped objects before rendering stored content.
 *
 * @param val - Untrusted value to check.
 *
 * @return Whether the value is an array of Docs blocks.
 */
// @terra-test-source docs.runtime.schema.is-doc-body
export const isDocBody = (val: unknown): val is DocBody =>
  Array.isArray(val) &&
  val.every(
    // @terra-test-source docs.runtime.schema.is-doc-body.block-predicate
    (block) => block && typeof block === 'object' && '_type' in block,
  );
