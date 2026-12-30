/**
 * runtime/content.mjs
 * Resolves canonical Markdown source for real hosted Docs writes.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { docsValToMd } from '../dist/lib/lib/docs/markdown-model.js';
import { isDocBody } from '../dist/lib/lib/runtime/schema.js';

/**
 * Chooses explicit raw source, otherwise serializes the actual visual editor block payload or retains existing source for metadata-only updates.
 *
 * @param input Hosted editor write payload.
 * @param prevSrc Existing stored Markdown for metadata-only updates.
 *
 * @return Canonical Markdown ready for persistence.
 */
export function hostedWriteSource(input, prevSrc = '') {
  if (typeof input.source === 'string') return input.source;
  if (input.content === undefined) return prevSrc;
  if (!isDocBody(input.content)) throw new TypeError('Document content must be a Docs block array.');
  return docsValToMd(input.content);
}

/**
 * Allows the empty draft required by new leaf creation without accepting empty or oversized saved documents.
 *
 * @param src Canonical Markdown source after choosing raw or visual editor input.
 * @param op Requested hosted document write operation.
 * @param exists Whether the target already has a stored page.
 *
 * @return Whether the source is acceptable for this exact operation.
 */
export function canPersistHostedSource(src, op, exists) {
  return src.length <= 1_000_000 && (Boolean(src.trim()) || (op === 'write.doc.editor' && !exists && src === ''));
}
