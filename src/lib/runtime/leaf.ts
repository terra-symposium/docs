/**
 * src/lib/runtime/leaf.ts
 * Normalizes and validates leaf metadata and Markdown source values.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { stringifyDocBody } from './content.js';

// TYPES
import type { DocBody } from '../types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/**
 * Narrows a host value to the ordered block array used by the editor.
 *
 * @param val Parsed content, which may already be a block array or another host shape.
 *
 * @return The original array when present, otherwise an empty document body.
 */
// @terra-test-source docs.runtime.leaf.portable-body
export const toPortableBody = (val: unknown): DocBody =>
  Array.isArray(val) ? (val as DocBody) : [];
/**
 * Produces the editable source for a leaf from Markdown or serialized block content.
 *
 * @param val Current leaf content from the host.
 *
 * @return Original Markdown text or a Markdown serialization of its Portable Text body.
 */
// @terra-test-source docs.runtime.leaf.current-source
export const currLeafSrc = (val: unknown): string =>
  typeof val === 'string'
    ? val
    : stringifyDocBody(
        toPortableBody(
          val && typeof val === 'object'
            ? Array.isArray((val as { main?: unknown }).main)
              ? (val as { main?: unknown }).main
              : (val as { content?: unknown }).content
            : val,
        ),
      );
