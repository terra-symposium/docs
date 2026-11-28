/**
 * astro/src/pages/docs/custom/datatable/core/shared.ts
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

// api
import { validateType } from './guards.js';

/*//////////////////////////////////////////////////
TYPE DEFINITIONS
//////////////////////////////////////////////////*/

/**  */
const FILTER_OPERATOR_VALUES = ['=', '!=', '>', '>=', '<', '<=', '~'] as const;

/**  */
export type FilterOp = (typeof FILTER_OPERATOR_VALUES)[number];

/**  */
export interface FilterToken {
  key: string;
  operator: FilterOp;
  value: string;
  negated: boolean;
}

/**  */
export interface ParsedFilterQuery {
  and: FilterToken[];
  or: FilterToken[];
}

/**  */
export type JsonValue =
  null | string | number | boolean | JsonValue[] | { [key: string]: JsonValue };

/**  */
export type UnknownRecord = Record<string, unknown>;

/**  */
export interface InlineSortDirective {
  id: string;
  desc: boolean;
  mode?: 'value' | 'has';
}

/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

/**  */
const INLINE_SORT_SOURCE = String.raw`Sort:(?:(has):)?([\w.]+)(?::(asc|desc|ascending|descending))?`;
const INLINE_SORT_PATTERN_GLOBAL = new RegExp(INLINE_SORT_SOURCE, 'gi');

/**
 * Supported comparison operators understood by the shared filter parser.
 * Exposed from the pure layer so framework-specific modules can surface
 * consistent operator listings without importing React-aware helpers.
 */
export const FILTER_OPERATORS = FILTER_OPERATOR_VALUES;

/**
 * Determines whether a value conforms to the {@link FilterToken} contract.
 *
 * @param value - Candidate value to validate.
 * @returns True when the value matches the filter token structure.
 */
export function isFilterToken(value: unknown): value is FilterToken {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const operatorValue = candidate.operator;

  if (typeof candidate.key !== 'string') return false;
  if (typeof candidate.value !== 'string') return false;
  if (typeof candidate.negated !== 'boolean') return false;
  if (typeof operatorValue !== 'string') return false;

  const normalizedOperator = operatorValue as FilterOp;
  return FILTER_OPERATORS.includes(normalizedOperator);
}

/*//////////////////////////////////////////////////
PRIMITIVE COERCION HELPERS
//////////////////////////////////////////////////*/

/**
 * Safely clones JSON-compatible values using the fastest available strategy.
 * Falls back to `JSON.parse(JSON.stringify(value))` when `structuredClone` is unavailable.
 */
export function deepClone<T>(value: T): T {
  if (typeof globalThis.structuredClone === 'function') return globalThis.structuredClone(value);
  const serialised = JSON.stringify(value);
  return serialised == null ? value : (JSON.parse(serialised) as T);
}

/**
 * Normalises an unknown value into a predictable string form.
 */
export function formatValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (validateType(['number', 'boolean', 'bigint'], value)) return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'symbol') return `Symbol(${value.description ?? ''})`;
  if (typeof value === 'function') return `[function ${value.name || 'anonymous'}]`;
  if (Array.isArray(value)) return `[${value.map(formatValue).join(', ')}]`;
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '[unserializable]';
  }
}

/**
 * Coerces loosely typed inputs into a boolean flag.
 */
export function toBoolean(value: unknown): boolean {
  if (typeof value === 'string')
    return !['false', '0', 'no', 'n'].includes(value.trim().toLowerCase());
  return Boolean(value);
}

/**
 * Retrieves a nested value from a record using dot-notation.
 */
export function getPath(source: unknown, path: string): unknown {
  if (!path.trim()) return source;
  return path
    .split('.')
    .filter(Boolean)
    .reduce<unknown>((current, key) => (current as UnknownRecord | undefined)?.[key], source);
}

/**
 * Writes a value to a nested path, producing a shallow clone of the target record.
 */
export function setPath<T extends UnknownRecord>(target: T, path: string, value: unknown): T {
  const segments = path.split('.').filter(Boolean);
  if (!segments.length) return target;
  const clone: UnknownRecord = { ...target };
  let cursor: UnknownRecord = clone;
  segments.forEach((segment, index) => {
    if (index === segments.length - 1) {
      cursor[segment] = value;
      return;
    }
    const existing = cursor[segment];
    const next =
      existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...(existing as UnknownRecord) }
        : {};
    cursor[segment] = next;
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
 */
export function parseFilterQuery(input: string): ParsedFilterQuery {
  if (!input.trim()) return { and: [], or: [] };
  const and: FilterToken[] = [];
  const or: FilterToken[] = [];
  const normalised = input
    .replace(/\s*\|\|\s*/g, ' OR ')
    .replace(/\s*&&\s*/g, ' AND ')
    .trim();
  normalised.split(' OR ').forEach((group) => {
    const groupHasOr = group.includes(' OR ') || normalised.includes(' OR ');
    group.split(' AND ').forEach((chunk) => {
      const trimmed = chunk.trim();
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
      const [, negation, rawKey, rawOperator, dQuoted, sQuoted, fallback] = match;
      const key = (rawKey ?? 'name').trim();
      const operatorToken = rawOperator?.toLowerCase();
      let operator: FilterOp = '=';
      if (operatorToken === 'contains' || operatorToken === '~') operator = '~';
      else if (operatorToken && FILTER_OPERATORS.includes(operatorToken as FilterOp))
        operator = operatorToken as FilterOp;
      let value = dQuoted ?? sQuoted ?? fallback ?? '';
      if ((rawOperator === ':' || rawOperator === '=') && value) {
        const nested = value.match(/^((?:>=|<=|>|<|!=))(.+)/);
        if (nested) {
          operator = nested[1] as FilterOp;
          value = nested[2] ?? '';
        }
      }
      if (
        (value.startsWith('"') && !value.endsWith('"')) ||
        (value.startsWith("'") && !value.endsWith("'"))
      )
        value = value.slice(1);
      list.push({
        key,
        operator,
        value,
        negated: Boolean(negation),
      });
    });
  });
  return { and, or };
}

/**
 * Evaluates a filter token against a record.
 */
export function evaluateFilterToken(
  record: UnknownRecord,
  token: FilterToken,
  resolveValue: (record: UnknownRecord, key: string) => unknown = getPath,
  transformValue?: (raw: unknown, key: string) => unknown,
): boolean {
  const raw = resolveValue(record, token.key);
  const value = transformValue ? transformValue(raw, token.key) : raw;
  const comparisonTarget = token.value.toLowerCase();
  if (comparisonTarget === 'defined') return token.negated ? value == null : value != null;
  if (comparisonTarget === 'null' || comparisonTarget === 'undefined')
    return token.negated ? value != null : value == null;
  if (token.operator === '~') {
    const haystack = formatValue(value).toLowerCase();
    // empty contains values show the full set while the user is still authoring a quoted phrase
    const result = comparisonTarget ? haystack.includes(comparisonTarget) : true;
    return token.negated ? !result : result;
  }
  if (typeof value === 'boolean' || ['true', 'false'].includes(comparisonTarget)) {
    const result = toBoolean(value) === (comparisonTarget === 'true');
    return token.negated ? !result : result;
  }
  const numericValue =
    typeof value === 'number' ? value : Number.parseFloat(formatValue(value) || 'NaN');
  const numericTarget = Number.parseFloat(token.value);
  if (!Number.isNaN(numericValue) && !Number.isNaN(numericTarget)) {
    const outcome = comparePrimitive(numericValue, numericTarget, token.operator);
    return token.negated ? !outcome : outcome;
  }
  const asDate = Date.parse(formatValue(value));
  const targetDate = Date.parse(token.value);
  if (!Number.isNaN(asDate) && !Number.isNaN(targetDate)) {
    const outcome = comparePrimitive(asDate, targetDate, token.operator);
    return token.negated ? !outcome : outcome;
  }
  const left = formatValue(value).toLowerCase();
  const outcome = comparePrimitive(left, comparisonTarget, token.operator);
  return token.negated ? !outcome : outcome;
}

/**
 * Applies a full filter query to a collection of records.
 */
export function applyFilter<T extends UnknownRecord>(
  records: T[],
  query: ParsedFilterQuery,
  resolveValue?: (record: T, key: string) => unknown,
  transformValue?: (raw: unknown, key: string) => unknown,
): T[] {
  if (!query.and.length && !query.or.length) return records;
  const resolver: (record: UnknownRecord, key: string) => unknown = resolveValue
    ? (record, key) => resolveValue(record as T, key)
    : getPath;
  return records.filter((record) => {
    if (query.or.length)
      return query.or.some((token) => evaluateFilterToken(record, token, resolver, transformValue));
    return query.and.every((token) => evaluateFilterToken(record, token, resolver, transformValue));
  });
}

/*//////////////////////////////////////////////////
SORT UTILITIES
//////////////////////////////////////////////////*/

/**
 * Extracts inline sort directives from a query string.
 */
export function extractInlineSorts(query: string): InlineSortDirective[] {
  return Array.from(query.matchAll(INLINE_SORT_PATTERN_GLOBAL)).flatMap(
    ([, mode, id, direction]) =>
      id
        ? [
            {
              id,
              desc: ['desc', 'descending'].includes((direction ?? '').toLowerCase()),
              mode: mode === 'has' ? 'has' : 'value',
            },
          ]
        : [],
  );
}

/**
 * Extracts the highest priority inline sort directive from a query string.
 */
export function extractInlineSort(query: string): InlineSortDirective | null {
  return extractInlineSorts(query)[0] ?? null;
}

/**
 * Removes inline sort directives from a query string.
 */
export function stripInlineSort(query: string): string {
  return query.replace(INLINE_SORT_PATTERN_GLOBAL, ' ').replace(/\s+/g, ' ').trim();
}

/*//////////////////////////////////////////////////
ARRAY HELPERS
//////////////////////////////////////////////////*/

/**
 * Collects unique values along a dot-notation path while preserving discovery order.
 */
export function collectUniqueValues(
  source: unknown[],
  path: string,
  options: {
    includeUndefined?: boolean;
    filter?: (value: unknown) => boolean;
    format?: (value: unknown) => string;
  } = {},
): unknown[] {
  if (!Array.isArray(source) || !path.trim()) return [];
  const { includeUndefined = false, filter = () => true, format = formatValue } = options;
  const seen = new Map<string, unknown>();
  source.forEach((entry) => {
    const value = getPath(entry, path);
    if (value === undefined && !includeUndefined) return;
    if (!filter(value)) return;
    const key = format(value);
    if (!seen.has(key)) seen.set(key, value);
  });
  return Array.from(seen.values());
}

/**
 * Performs a shallow equality check between two arrays.
 */
export function shallowArrayEqual<T>(left: readonly T[], right: readonly T[]): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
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
 * @param operator - Operator describing the comparison to perform.
 * @returns True when the comparison succeeds.
 */
function comparePrimitive<T extends string | number>(
  left: T,
  right: T,
  operator: FilterOp,
): boolean {
  switch (operator) {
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
