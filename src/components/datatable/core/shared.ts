/**
 * src/components/datatable/core/shared.ts
 *
 * This module deliberately avoids importing any React-specific APIs so that it can be
 * safely consumed by both client components and framework-agnostic code (e.g. tests,
 * data helpers, workers). The helpers here focus on pure data manipulation used by
 * multiple parts of the DataTable implementation such as filtering, sorting, cloning,
 * and structural comparison.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { validType } from './guards.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * One comparison operator supported by a parsed filter token.
 */
export type FilterOp = (typeof FILTER_OP_VALS)[number];

/**
 * A parsed field comparison, including its operator and negation state.
 */
export interface FilterToken {
  key: string;
  operator: FilterOp;
  value: string;
  negated: boolean;
}

/**
 * Parsed query clauses; entries within each bucket are combined with AND or OR.
 */
export interface ParsedFilterQuery {
  and: FilterToken[];
  or: FilterToken[];
}

/**
 * JSON-compatible data accepted by the table's cloning and export helpers.
 */
export type JsonVal = null | string | number | boolean | JsonVal[] | { [key: string]: JsonVal };

/**
 * A string-keyed object whose values have not yet been validated.
 */
export type UnknownRecord = Record<string, unknown>;

/**
 * A sort directive embedded in the filter query text.
 */
export interface InlineSortDirective {
  id: string;
  desc: boolean;
  mode?: 'value' | 'has';
}


/*//////////////////////////////////////////////////
TYPE DEFINITIONS
//////////////////////////////////////////////////*/

/**
 * Filter operators accepted by the query parser and evaluator.
 */
const FILTER_OP_VALS = ['=', '!=', '>', '>=', '<', '<=', '~'] as const;







/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the inline sort grammar readable before compiling the reusable global matcher.
/**
 * Regular expression source for inline sort directives in a query.
 */
const INLINE_SORT_SRC = String.raw`Sort:(?:(has):)?([\w.]+)(?::(asc|desc|ascending|descending))?`;
const INLINE_SORT_PATTERN_GLOBAL = new RegExp(INLINE_SORT_SRC, 'gi');

/**
 * Supported comparison operators understood by the shared filter parser.
 * Exposed from the pure layer so framework-specific modules can surface
 * consistent operator listings without importing React-aware helpers.
 */
export const FILTER_OPS = FILTER_OP_VALS;

/**
 * Determines whether a value conforms to the {@link FilterToken} contract.
 *
 * @param val - Candidate value to validate.
 *
 * @returns True when the value matches the filter token structure.
 */
export function isFilterToken(val: unknown): val is FilterToken {
  if (!val || typeof val !== 'object') return false;
  const candidate = val as Record<string, unknown>;
  const opVal = candidate.operator;

  if (typeof candidate.key !== 'string') return false;
  if (typeof candidate.value !== 'string') return false;
  if (typeof candidate.negated !== 'boolean') return false;
  if (typeof opVal !== 'string') return false;

  return FILTER_OPS.includes(opVal as FilterOp);
}

/*//////////////////////////////////////////////////
PRIMITIVE COERCION HELPERS
//////////////////////////////////////////////////*/

/**
 * Safely clones JSON-compatible values using the fastest available strategy.
 * Falls back to `JSON.parse(JSON.stringify(value))` when `structuredClone` is unavailable.
 *
 * @param val - Value copied before mutation or independent storage.
 *
 * @returns A clone of the input, retaining the input type.
 */
export function deepClone<T>(val: T): T {
  if (typeof globalThis.structuredClone === 'function') return globalThis.structuredClone(val);
  const serialised = JSON.stringify(val);
  return serialised == null ? val : (JSON.parse(serialised) as T);
}

/**
 * Normalises an unknown value into a predictable string form.
 *
 * @param val - Value to format for display, filtering, or comparison.
 *
 * @returns A stable string representation, with empty text for nullish values.
 */
export function fmtVal(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  if (validType(['number', 'boolean', 'bigint'], val)) return String(val);
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'symbol') return `Symbol(${val.description ?? ''})`;
  if (typeof val === 'function') return `[function ${val.name || 'anonymous'}]`;
  if (Array.isArray(val)) return `[${val.map(fmtVal).join(', ')}]`;
  try {
    return JSON.stringify(val) ?? '';
  } catch {
    return '[unserializable]';
  }
}

/**
 * Coerces loosely typed inputs into a boolean flag.
 *
 * @param val - Value interpreted as a boolean setting.
 *
 * @returns False for the string values `false`, `0`, `no`, or `n`; otherwise its truthiness.
 */
export function toBoolean(val: unknown): boolean {
  if (typeof val === 'string') return !['false', '0', 'no', 'n'].includes(val.trim().toLowerCase());
  return Boolean(val);
}

/**
 * Retrieves a nested value from a record using dot-notation.
 *
 * @param src - Root value from which the path is read.
 * @param path - Dot-separated property path; an empty path returns the source.
 *
 * @returns The nested value, or `undefined` when an intermediate property is absent.
 */
export function getPath(src: unknown, path: string): unknown {
  if (!path.trim()) return src;
  return path
    .split('.')
    .filter(Boolean)
    .reduce<unknown>((c, k) => (c as UnknownRecord | undefined)?.[k], src);
}

/**
 * Writes a value to a nested path, producing a shallow clone of the target record.
 *
 * @param tgt - Record copied before the nested update is applied.
 * @param path - Dot-separated destination path.
 * @param val - Value assigned at the final path segment.
 *
 * @returns A shallow copy with cloned intermediate objects along the path.
 */
export function setPath<T extends UnknownRecord>(tgt: T, path: string, val: unknown): T {
  const segments = path.split('.').filter(Boolean);
  if (!segments.length) return tgt;
  const clone: UnknownRecord = { ...tgt };
  let cursor: UnknownRecord = clone;
  segments.forEach((s, i) => {
    if (i === segments.length - 1) {
      cursor[s] = val;
      return;
    }
    const existing = cursor[s];
    const next =
      existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...(existing as UnknownRecord) }
        : {};
    cursor[s] = next;
    cursor = next;
  });

  return clone as T;
}

/*//////////////////////////////////////////////////
FILTER PARSING AND EVALUATION
//////////////////////////////////////////////////*/

/**
 * Tokenises a raw filter query into AND / OR buckets.
 *
 * Supported operators: =, !=, >, >=, <, <=, ~ (contains).
 * Negated clauses can be prefixed with `!` or `-`.
 *
 * @param input - Query text containing field comparisons and boolean clauses.
 *
 * @returns Parsed clauses split into AND and OR buckets.
 */
export function parseFilterQuery(input: string): ParsedFilterQuery {
  if (!input.trim()) return { and: [], or: [] };
  const and: FilterToken[] = [];
  const or: FilterToken[] = [];
  const norm = input
    .replace(/\s*\|\|\s*/g, ' OR ')
    .replace(/\s*&&\s*/g, ' AND ')
    .trim();
  norm.split(' OR ').forEach((g) => {
    const groupHasOr = g.includes(' OR ') || norm.includes(' OR ');
    g.split(' AND ').forEach((c) => {
      const trimmed = c.trim();
      if (!trimmed) return;
      const match =
        trimmed.match(
          /^(!|-)?([\w.]+):(?:(contains|!=|>=|<=|>|<|=|~):)?(?:"([^"]*)"|'([^']*)'|(.+))$/i,
        ) ??
        trimmed.match(
          /^(!|-)?([\w.]+)\s*(!=|>=|<=|>|<|=|~|contains|:)?\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))?$/i,
        );
      const list = groupHasOr ? or : and;
      if (!match) {
        list.push({ key: 'name', operator: '~', value: trimmed, negated: false });
        return;
      }
      const [, negation, rawKey, rawOp, dQuoted, sQuoted, fallback] = match;
      // hygiene-ignore single-use -- Normalize the optional field token before assembling its filter record.
      const key = (rawKey ?? 'name').trim();
      const opToken = rawOp?.toLowerCase();
      let op: FilterOp = '=';
      if (opToken === 'contains' || opToken === '~') op = '~';
      else if (opToken && FILTER_OPS.includes(opToken as FilterOp)) op = opToken as FilterOp;
      let val = dQuoted ?? sQuoted ?? fallback ?? '';
      if ((rawOp === ':' || rawOp === '=') && val) {
        const nested = val.match(/^((?:>=|<=|>|<|!=))(.+)/);
        if (nested) {
          op = nested[1] as FilterOp;
          val = nested[2] ?? '';
        }
      }
      if (
        (val.startsWith('"') && !val.endsWith('"')) ||
        (val.startsWith("'") && !val.endsWith("'"))
      )
        val = val.slice(1);
      list.push({
        key,
        operator: op,
        value: val,
        negated: Boolean(negation),
      });
    });
  });
  return { and, or };
}

/**
 * Evaluates a filter token against a record.
 *
 * @param record - Record whose field value is being checked.
 * @param token - Parsed comparison, including field path and negation.
 * @param resVal - Field resolver used for dotted paths or custom lookup.
 * @param transformVal - Optional schema transform applied before comparison.
 *
 * @returns Whether the resolved field satisfies the token after negation.
 */
export function evalFilterToken(
  record: UnknownRecord,
  token: FilterToken,
  resVal: (record: UnknownRecord, key: string) => unknown = getPath,
  transformVal?: (raw: unknown, key: string) => unknown,
): boolean {
  const raw = resVal(record, token.key);
  const val = transformVal ? transformVal(raw, token.key) : raw;
  const comparisonTgt = token.value.toLowerCase();
  if (comparisonTgt === 'defined') return token.negated ? val == null : val != null;
  if (comparisonTgt === 'null' || comparisonTgt === 'undefined')
    return token.negated ? val != null : val == null;
  if (token.operator === '~') {
    // empty contains values show the full set while the user is still authoring a quoted phrase
    const result = comparisonTgt ? fmtVal(val).toLowerCase().includes(comparisonTgt) : true;
    return token.negated ? !result : result;
  }
  if (typeof val === 'boolean' || ['true', 'false'].includes(comparisonTgt)) {
    const result = toBoolean(val) === (comparisonTgt === 'true');
    return token.negated ? !result : result;
  }
  const numericVal = typeof val === 'number' ? val : Number.parseFloat(fmtVal(val) || 'NaN');
  const numericTgt = Number.parseFloat(token.value);
  if (!Number.isNaN(numericVal) && !Number.isNaN(numericTgt)) {
    const outcome = compPrimitive(numericVal, numericTgt, token.operator);
    return token.negated ? !outcome : outcome;
  }
  const asDate = Date.parse(fmtVal(val));
  const tgtDate = Date.parse(token.value);
  if (!Number.isNaN(asDate) && !Number.isNaN(tgtDate)) {
    const outcome = compPrimitive(asDate, tgtDate, token.operator);
    return token.negated ? !outcome : outcome;
  }
  const outcome = compPrimitive(fmtVal(val).toLowerCase(), comparisonTgt, token.operator);
  return token.negated ? !outcome : outcome;
}

/**
 * Applies a full filter query to a collection of records.
 *
 * @param records - Source rows to retain or exclude.
 * @param query - Parsed AND and OR clauses to evaluate.
 * @param resVal - Optional row-aware resolver for field paths.
 * @param transformVal - Optional transform applied to resolved field values.
 *
 * @returns The original rows matching the query, preserving their order.
 */
export function applyFilter<T extends UnknownRecord>(
  records: T[],
  query: ParsedFilterQuery,
  resVal?: (record: T, key: string) => unknown,
  transformVal?: (raw: unknown, key: string) => unknown,
): T[] {
  if (!query.and.length && !query.or.length) return records;
  const resolver: (record: UnknownRecord, key: string) => unknown = resVal
    ? (record, key) => resVal(record as T, key)
    : getPath;
  return records.filter((r) => {
    if (query.or.length) return query.or.some((t) => evalFilterToken(r, t, resolver, transformVal));
    return query.and.every((t) => evalFilterToken(r, t, resolver, transformVal));
  });
}

/*//////////////////////////////////////////////////
SORT UTILITIES
//////////////////////////////////////////////////*/

/**
 * Extracts every inline sort directive in query order.
 *
 * @param query - Query text that may contain `Sort:` directives.
 *
 * @returns Sort rules in the order they appear in the query.
 */
export function extractInlineSorts(query: string): InlineSortDirective[] {
  return Array.from(query.matchAll(INLINE_SORT_PATTERN_GLOBAL)).flatMap(([, m, i, d]) =>
    i
      ? [
          {
            id: i,
            desc: ['desc', 'descending'].includes((d ?? '').toLowerCase()),
            mode: m === 'has' ? 'has' : 'value',
          },
        ]
      : [],
  );
}

/**
 * Returns the first inline sort directive, which has the highest priority.
 *
 * @param query - Query text that may contain inline sort directives.
 *
 * @returns The first sort rule, or `null` when the query has none.
 */
export function extractInlineSort(query: string): InlineSortDirective | null {
  return extractInlineSorts(query)[0] ?? null;
}

/**
 * Removes inline sort directives while preserving the remaining query terms.
 *
 * @param query - Query text that may contain inline sort directives.
 *
 * @returns Filter text with sort directives removed and whitespace normalized.
 */
export function stripInlineSort(query: string): string {
  return query.replace(INLINE_SORT_PATTERN_GLOBAL, ' ').replace(/\s+/g, ' ').trim();
}

/*//////////////////////////////////////////////////
ARRAY HELPERS
//////////////////////////////////////////////////*/

/**
 * Collects unique values along a dot-notation path while preserving discovery order.
 *
 * @param src - Rows or values in which the field path is inspected.
 * @param path - Dot-notation path whose distinct values are collected.
 * @param opts - Controls undefined values, filtering, and identity formatting.
 *
 * @returns The first value for each formatted key, in source order.
 */
export function collectUniqueVals(
  src: unknown[],
  path: string,
  opts: {
    includeUndefined?: boolean;
    filter?: (val: unknown) => boolean;
    format?: (val: unknown) => string;
  } = {},
): unknown[] {
  if (!Array.isArray(src) || !path.trim()) return [];
  const { includeUndefined = false, filter = () => true, format: fmt = fmtVal } = opts;
  const seen = new Map<string, unknown>();
  src.forEach((e) => {
    const val = getPath(e, path);
    if (val === undefined && !includeUndefined) return;
    if (!filter(val)) return;
    const key = fmt(val);
    if (!seen.has(key)) seen.set(key, val);
  });
  return Array.from(seen.values());
}

/**
 * Performs a shallow equality check between two arrays.
 *
 * @param left - First array to compare by element identity.
 * @param right - Second array to compare by element identity.
 *
 * @returns Whether both arrays contain the same references in the same order.
 */
export function shallowArrayEqual<T>(left: readonly T[], right: readonly T[]): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) if (left[i] !== right[i]) return false;
  return true;
}

/*//////////////////////////////////////////////////
INTERNAL UTILITIES
//////////////////////////////////////////////////*/

/**
 * Compares primitive operands using a filter operator.
 *
 * @param left - Left-hand operand.
 * @param right - Right-hand operand.
 * @param op - Operator describing the comparison to perform.
 * @returns True when the comparison succeeds.
 */
function compPrimitive<T extends string | number>(left: T, right: T, op: FilterOp): boolean {
  switch (op) {
    case '=':
      return left === right;
    case '!=':
      return left !== right;
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    default:
      return false;
  }
}
