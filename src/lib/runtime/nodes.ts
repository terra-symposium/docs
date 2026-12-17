/**
 * src/lib/runtime/nodes.ts
 * Pure utility functions for parsing and rendering node blocks.
 * Extracted from the React component to prevent circular dependencies.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../regex.mjs';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/**
 * Canonical fallback `Nodes` block used when a document has no explicit graph markup.
 *
 * @remarks
 * The template keeps the editor and migration paths aligned on a minimal valid node payload.
 */
export const EMPTY_NODES = `\n\n<Nodes\n  nodes={\`[\n    { "data": { "title": "Start" }, "id": "start", "type": "origin" }\n  ]\`}\n  edges={\`[]\`}\n  direction="TB"\n  height={400}\n/>\n\n`;

/**
 * Encodes node payload arrays into a serializer-safe string literal.
 *
 * @param val - Node or edge array to encode for serializer round-tripping.
 * @param compact - Keep the JSON on one line for dense edge arrays.
 *
 * @return Backtick-wrapped array literal with characters escaped for MDX attribute round-tripping; non-arrays encode as an empty array.
 *
 * @remarks
 * A template literal keeps the payload readable while preventing mdxeditor from compacting the
 * payload back into a raw array expression during code/edit round-trips.
 */
// @terra-test-source docs.runtime.nodes.encode-payload
export const encodeNodesPayload = (val: unknown, compact = false): string =>
  `\`${(Array.isArray(val)
    ? compact
      ? JSON.stringify(val)
      : `[\n${val
          .map(
            // @terra-test-source docs.runtime.nodes.encode-payload.item
            (i) => `    ${literal(i)}`,
          )
          .join(',\n')}\n  ]`
    : '[]'
  )
    .replace(HygieneRegex.REGEX_G_REGEX_12(), '\\\\')
    .replace(HygieneRegex.REGEX_G_REGEX_18(), '\\`')
    .replace(HygieneRegex.REGEX_G_REGEX_16(), '\\$')}\``;

/**
 * Parses a serializer-safe node payload and reports whether it was a valid array.
 *
 * @param val - Raw array or canonical serialized node payload.
 *
 * @return Parsed array payload and its validity.
 *
 * @remarks Accepts structured arrays and the canonical backtick-wrapped JSON form.
 */
// @terra-test-source docs.runtime.nodes.parse-payload
export function parseNodesPayload(val: unknown): { items: unknown[]; valid: boolean } {
  if (Array.isArray(val)) return { items: val, valid: true };
  if (typeof val !== 'string' || !val.trim()) return { items: [], valid: false };
  try {
    const source =
      val.trim().startsWith('`') && val.trim().endsWith('`')
        ? val.trim().slice(1, -1).replace(HygieneRegex.REGEX_G_REGEX_15(), '`').replace(HygieneRegex.REGEX_G_REGEX_14(), '$').replace(HygieneRegex.REGEX_G_REGEX_13(), '\\')
        : val.trim();
    const parsed = JSON.parse(source) as unknown;
    return Array.isArray(parsed) ? { items: parsed, valid: true } : { items: [], valid: false };
  } catch {
    return { items: [], valid: false };
  }
}

/**
 * Decodes a serializer-safe node payload back into an array.
 *
 * @param val - Raw array or canonical serialized node payload.
 *
 * @return Parsed array payload, or an empty array for blank, malformed, or non-array input.
 *
 * @remarks Use `parseNodesPayload` when callers need to distinguish invalid data from an empty array.
 */
// @terra-test-source docs.runtime.nodes.decode-payload
export const decodeNodesPayload = (val: unknown): unknown[] => parseNodesPayload(val).items;

const RENDERABLE_NODE_TYPES = new Set(['data', 'decision', 'erd', 'group', 'note', 'origin', 'process', 'terminal', 'terminator']);

/**
 * Checks that a Nodes diagram has renderable nodes and references valid endpoints.
 *
 * @param rawNodes - Raw or serialized graph nodes.
 * @param rawEdges - Raw or serialized graph edges.
 *
 * @return A reader-facing error when the graph cannot render, otherwise `undefined`.
 */
// @terra-test-source docs.runtime.nodes.validation
export function validateNodesBlockData(rawNodes: unknown, rawEdges: unknown): string | undefined {
  const parsedNodes = parseNodesPayload(rawNodes);
  if (!parsedNodes.valid) return 'Diagram data is invalid: nodes must be a JSON array.';
  if (!parsedNodes.items.length) return 'Diagram data is invalid: add at least one node.';

  const ids = new Set<string>();
  for (const [index, item] of parsedNodes.items.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return `Diagram data is invalid: node ${index + 1} must be an object.`;
    const node = item as Record<string, unknown>;
    if (
      typeof node.id !== 'string' ||
      !node.id.trim() ||
      typeof node.type !== 'string' ||
      !RENDERABLE_NODE_TYPES.has(node.type) ||
      !node.data ||
      typeof node.data !== 'object' ||
      Array.isArray(node.data)
    ) {
      return `Diagram data is invalid: node ${index + 1} needs a supported type, a non-empty string id, and an object data field.`;
    }
    const id = node.id;
    if (ids.has(id)) return `Diagram data is invalid: node id "${id}" is repeated.`;
    ids.add(id);
  }

  const parsedEdges = rawEdges === undefined || rawEdges === null ? { items: [], valid: true } : parseNodesPayload(rawEdges);
  if (!parsedEdges.valid) return 'Diagram data is invalid: edges must be a JSON array.';
  const edgeIds = new Set<string>();
  for (const [index, item] of parsedEdges.items.entries()) {
    if (!item || typeof item !== 'object') return `Diagram data is invalid: edge ${index + 1} must be an object.`;
    const edge = item as Record<string, unknown>;
    if (typeof edge.id !== 'string' || !edge.id.trim() || typeof edge.source !== 'string' || !edge.source.trim() || typeof edge.target !== 'string' || !edge.target.trim()) {
      return `Diagram data is invalid: edge ${index + 1} needs string id, source, and target fields.`;
    }
    if (edgeIds.has(edge.id)) return `Diagram data is invalid: edge id "${edge.id}" is repeated.`;
    edgeIds.add(edge.id);
    if (!ids.has(edge.source) || !ids.has(edge.target)) return `Diagram data is invalid: edge "${edge.id}" refers to a missing node.`;
  }
}
/*//////////////////////////////////////////////////
FUNCTIONS
//////////////////////////////////////////////////*/

/**
 * Serializes a value into a compact literal suitable for inline MDX attributes.
 *
 * @param v - Value to stringify.
 *
 * @return A one-line literal that stays readable inside MDX attribute shells.
 *
 * @remarks Keeps serialized node metadata compact enough to embed inside MDX attributes.
 */
// @terra-test-source docs.runtime.nodes.literal
const literal = (v: unknown): string => {
  // @terra-test-source docs.runtime.nodes.literal.array-item
  if (Array.isArray(v)) return `[${v.map(literal).join(', ')}]`;
  if (v && typeof v === 'object')
    return `{ ${Object.entries(v as Record<string, unknown>)
      .sort(
        // @terra-test-source docs.runtime.nodes.literal.sort-keys
        ([l], [r]) => l.localeCompare(r),
      )
      .map(
        // @terra-test-source docs.runtime.nodes.literal.object-entry
        ([k, e]) => `${JSON.stringify(k)}: ${literal(e)}`,
      )
      .join(', ')} }`;
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean') return `${v}`;
  if (v === null) return 'null';
  return 'undefined';
};
