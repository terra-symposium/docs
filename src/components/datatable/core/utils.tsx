/**
 * src/components/datatable/core/utils.tsx
 * DataTable stores, selectors, coercion, sorting, and export helpers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
// prettier-ignore
import { applyFilter, collectUniqueVals, deepClone, extractInlineSort, extractInlineSorts, fmtVal, getPath, isFilterToken, parseFilterQuery, setPath, stripInlineSort, toBoolean, } from './shared.js';
// prettier-ignore
import { isBoolean, isFn, isNumber, isRecord, isString, trimmed, validType } from './guards.js';
import { useStore } from '@nanostores/react';
import { map } from 'nanostores';
import { useMemo } from 'react';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';

// TYPES
import type { FilterToken } from './shared.js';
// prettier-ignore
import type { CacheBucket, CacheRecord, DataRecord, DataTablePersistedUi, FilterState, InterfaceCfg, InterfaceExportBundle, InterfaceExportOpts, MergeMode, PatchBundle, RecordDiffOpts, SchemaAttr, TableCol, TableRow, TableRowCell, ViewCfg, } from './types.js';
import type { SortingState } from '@tanstack/react-table';
import type { MapStore } from 'nanostores';

export {
  applyFilter,
  collectUniqueVals as collectUniqueValues,
  deepClone,
  extractInlineSort,
  extractInlineSorts,
  fmtVal as formatValue,
  getPath as get,
  parseFilterQuery,
  setPath as setDeep,
  stripInlineSort,
  toBoolean,
};

/*//////////////////////////////////////////////////
EXPORTED TYPES
//////////////////////////////////////////////////*/

export type {
  AttrType as AttributeType,
  CacheBucket,
  CacheRecord,
  DataRecord,
  DataSrc as DataSource,
  DataTablePersistedUi,
  EditorField,
  FieldOpt as FieldOption,
  FilterState,
  InterfaceCfg as InterfaceConfig,
  InterfaceExportBundle,
  InterfaceExportOpts as InterfaceExportOptions,
  MergeMode,
  PatchBundle,
  RecordDiffOpts as RecordDiffOptions,
  SchemaAttr as SchemaAttribute,
  SrcGroups as SourceGroups,
  SubEditorProps,
  TableCol as TableColumn,
  TableMeta,
  TableRow,
  TableRowCell,
  TagsOpt as TagsOption,
  ViewCfg as ViewConfig,
} from './types.js';

// SCHEMA CONSTANTS
/**
 * Attribute kinds accepted by the DataTable schema editor.
 */
export const ATTR_TYPES = [
  'text',
  'number',
  'boolean',
  'date',
  'select',
  'image',
  'phone',
  'url',
] as const;

/*//////////////////////////////////////////////////
CACHE HELPERS
//////////////////////////////////////////////////*/

/**
 * Returns `true` when a cache bucket is a patch bundle.
 *
 * @param val - Cache value to inspect.
 *
 * @returns Whether the value contains an array of record updates.
 */
// @terra-test-source docs.datatable.cache.is-patch-bundle
export const isPatchBundle = (val: unknown): val is PatchBundle =>
  isRecord(val) && Array.isArray(val.updates);

/**
 * Extracts row data from a cache bucket.
 *
 * @param bucket - Array cache entry, patch bundle, or absent bucket.
 *
 * @returns Cached rows, patch updates, or an empty array when no rows exist.
 */
// @terra-test-source docs.datatable.cache.extract-rows
export const extractRows = (bucket: CacheBucket | undefined): unknown[] =>
  Array.isArray(bucket) ? bucket : isPatchBundle(bucket) ? bucket.updates : [];

/**
 * Resolves cache rows and an optional patch bundle.
 *
 * @param bucket - Cache entry to interpret.
 *
 * @returns Rows alongside the patch bundle when the entry uses that form.
 */
// @terra-test-source docs.datatable.cache.resolve
export const resCacheBucket = (
  bucket: CacheBucket | undefined,
): { rows: unknown[]; bundle: PatchBundle | null } => ({
  rows: extractRows(bucket),
  bundle: isPatchBundle(bucket) ? bucket : null,
});

/**
 * Writes rows back into a cache bucket.
 *
 * @param bucket - Existing cache entry whose representation should be preserved.
 * @param rows - Replacement row values.
 *
 * @returns The rows in the original array or patch-bundle representation.
 */
// @terra-test-source docs.datatable.cache.assign-rows
export const assignCacheRows = (bucket: CacheBucket | undefined, rows: unknown[]): CacheBucket =>
  isPatchBundle(bucket) ? { ...bucket, updates: rows } : rows;

/**
 * Removes a top-level key from a record.
 *
 * @param record - Source object to copy without the selected property.
 * @param key - Property name to omit.
 *
 * @returns A shallow copy with the selected property removed.
 */
// @terra-test-source docs.datatable.record-keys.omit
export function omitRecordKey<T extends Record<string, unknown>>(record: T, key: string): T {
  const { [key]: removed, ...rest } = record;
  void removed;
  return rest as T;
}

/**
 * Renames a top-level key on a record.
 *
 * @param record - Source object containing the current property.
 * @param key - Existing property name to replace.
 * @param nextKey - New property name for the existing value.
 *
 * @returns A shallow copy with the property stored under its new name.
 */
// @terra-test-source docs.datatable.record-keys.rename
export function renameRecordKey(
  record: Record<string, unknown>,
  key: string,
  nextKey: string,
): Record<string, unknown> {
  return { ...omitRecordKey(record, key), [nextKey]: record[key] };
}

/**
 * Replaces or removes the source key mapped by a field.
 *
 * @param mapping - Field-to-source-key mapping to update.
 * @param key - Current source key to find in the mapping values.
 * @param nextKey - Replacement source key, or omitted to remove the mapping.
 *
 * @returns The updated mapping, or the original mapping when no match exists.
 */
// @terra-test-source docs.datatable.record-keys.replace-mapping
export function replaceMappingVal(
  mapping: Record<string, string>,
  key: string,
  nextKey?: string,
): Record<string, string> {
  const field = Object.keys(mapping).find(
    // @terra-test-source docs.datatable.record-keys.find-mapping
    (n) => mapping[n] === key,
  );
  return !field
    ? mapping
    : nextKey
      ? { ...mapping, [field]: nextKey }
      : omitRecordKey(mapping, field);
}

/**
 * Replaces or removes a value in a unique string list.
 *
 * @param vals - Optional list to update.
 * @param val - Existing list entry to remove.
 * @param nextVal - Optional replacement entry to add.
 *
 * @returns A deduplicated list with the requested replacement applied.
 */
// @terra-test-source docs.datatable.record-keys.replace-list
export function replaceListVal(
  vals: string[] | undefined,
  val: string,
  nextVal?: string,
): string[] {
  const next = new Set(vals ?? []);
  next.delete(val);
  if (nextVal) next.add(nextVal);
  return Array.from(next);
}

/*//////////////////////////////////////////////////
STORES
//////////////////////////////////////////////////*/

/**
 * Shared filter state for DataTable instances.
 */
export const $filters = map<FilterState>({});

/**
 * Creates an interface config store.
 *
 * @param cfg - Initial interface definition.
 *
 * @returns A Nanostores store containing the editable interface state.
 */
// @terra-test-source docs.datatable.cache.interface-store
export const createInterfaceStore = (cfg: InterfaceCfg): MapStore<InterfaceCfg> =>
  map<InterfaceCfg>(cfg);

/**
 * Creates a cache store.
 *
 * @param cache - Initial source cache; omitted input creates an empty cache.
 *
 * @returns A Nanostores store containing cache buckets by source id.
 */
// @terra-test-source docs.datatable.cache.create-store
export const createCacheStore = (cache: CacheRecord = {}): MapStore<CacheRecord> =>
  map<CacheRecord>(cache);

/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the phone input rule named alongside the link rule for type inference.
const PHONE_PATTERN = /^[\d\s\-+()]*$/;
// hygiene-ignore single-use -- Keep the URL input rule named alongside the phone rule for type inference.
const LINK_PATTERN = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/;

/*//////////////////////////////////////////////////
UTILITIES
//////////////////////////////////////////////////*/

/**
 * Downloads a JSON value as a browser-generated file.
 *
 * @param data - Value serialized into the downloaded JSON document.
 * @param name - Filename assigned to the downloaded document.
 */
// @terra-test-source docs.datatable.utils.download
export function download(data: unknown, name: string): void {
  Object.assign(document.createElement('a'), {
    href: `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`,
    download: name,
  }).click();
}

/**
 * Converts primitive schema values to strings, optionally preserving whitespace.
 *
 * @param val - Candidate scalar value from a field or configuration input.
 * @param opts - Whether to retain leading and trailing whitespace.
 *
 * @returns The converted string, or an empty string for unsupported values.
 */
// @terra-test-source docs.datatable.utils.trimmed-string
export function toTrimmedString(val: unknown, opts: { preserveWhitespace?: boolean } = {}): string {
  return isString(val) || isNumber(val) || isBoolean(val) || typeof val === 'bigint'
    ? opts.preserveWhitespace
      ? String(val)
      : String(val).trim()
    : '';
}

/**
 * Returns the direct record key when a column uses an accessor key.
 *
 * @param col - Column definition to inspect.
 *
 * @returns The accessor path, or `null` when the column uses another accessor form.
 */
// @terra-test-source docs.datatable.accessor.get-key
export function getAccessorKey(col: TableCol): string | null {
  return 'accessorKey' in col && isString(col.accessorKey) ? col.accessorKey : null;
}

/**
 * Returns the callback for columns that derive their value from a row.
 *
 * @param col - Column definition to inspect.
 *
 * @returns Its row accessor, or `null` when no accessor function is configured.
 */
// @terra-test-source docs.datatable.accessor.get-function
export function getAccessor(col: TableCol): ((row: DataRecord, index: number) => unknown) | null {
  return 'accessorFn' in col && isFn(col.accessorFn)
    ? (col.accessorFn as (row: DataRecord, index: number) => unknown)
    : null;
}

/**
 * Checks whether a column can resolve values without falling back to schema paths.
 *
 * @param col - Column definition to inspect.
 *
 * @returns Whether the column has a direct key or computed accessor.
 */
// @terra-test-source docs.datatable.accessor.has
export const hasAccessor = (col: TableCol): boolean =>
  Boolean(getAccessor(col) || getAccessorKey(col));

/**
 * Combines a draft with its base row while retaining a valid row identifier.
 *
 * @param base - Record supplying default values and the fallback `_id`.
 * @param input - Optional draft values that override the base record.
 *
 * @returns The base row or a merged record with its identifier normalized.
 */
// @terra-test-source docs.datatable.draft.normalize
export function normDraft(base: DataRecord, input?: DataRecord): DataRecord {
  return !input
    ? base
    : {
        ...base,
        ...input,
        _id: trimmed(input._id) || base._id,
      };
}

/**
 * Sanitizes persisted filter and column settings before table initialization.
 *
 * @param src - Untrusted persisted UI value.
 *
 * @returns A snapshot containing only supported filter, order, size, and visibility values.
 */
// @terra-test-source docs.datatable.persisted-ui.coerce
export function coerceUi(src: unknown): DataTablePersistedUi {
  const ui = isRecord(src) ? src : {};
  const cols = isRecord(ui.columns) ? ui.columns : isRecord(ui.cols) ? ui.cols : {};
  return {
    filter: isString(ui.filter) ? ui.filter : '',
    columns: {
      order: Array.isArray(cols.order)
        ? cols.order.filter(
            // @terra-test-source docs.datatable.persisted-ui.valid-order
            (v): v is string => !!trimmed(v),
          )
        : [],
      sizing: Object.fromEntries(
        Object.entries(isRecord(cols.sizing) ? cols.sizing : {}).filter(
          // @terra-test-source docs.datatable.persisted-ui.valid-sizing
          ([, v]) => isNumber(v) && Number.isFinite(v),
        ),
      ) as Record<string, number>,
      visibility: Object.fromEntries(
        Object.entries(isRecord(cols.visibility) ? cols.visibility : {}).filter(
          // @terra-test-source docs.datatable.persisted-ui.valid-visibility
          ([, v]) => isBoolean(v),
        ) as [string, boolean][],
      ),
    },
  };
}

/** Empty fallback view config. */
export const EMPTY_VIEW_CFG: ViewCfg = { groups: [] };

/**
 * Normalizes legacy or partial group data into a view configuration.
 *
 * @param src - Raw group array or object containing a `groups` array.
 *
 * @returns A view configuration with unique string fields and stable labels.
 */
// @terra-test-source docs.datatable.view-config.coerce
export function coerceViewCfg(src: unknown): ViewCfg {
  const groups = Array.isArray(src) ? src : isRecord(src) ? src.groups : null;
  return !Array.isArray(groups)
    ? EMPTY_VIEW_CFG
    : {
        groups: groups.flatMap(
          // @terra-test-source docs.datatable.view-config.normalize-groups
          (g, i) => {
            if (!isRecord(g)) return [];
            // hygiene-ignore single-use -- Sanitize each group's field list before constructing the view config.
            const fields = Array.isArray(g.fields)
              ? g.fields.filter(
                  // @terra-test-source docs.datatable.view-config.string-fields
                  (f): f is string => isString(f),
                )
              : [];
            const label = isString(g.label) ? g.label : isString(g.header) ? g.header : '';
            return [
              {
                id: trimmed(g.id) || label || `group_${i + 1}`,
                label: label.trim() || 'Group',
                fields: Array.from(new Set(fields)),
              },
            ];
          },
        ),
      };
}

/**
 * Resolves configured field order and fields omitted from the view.
 *
 * @param schema - Available schema fields.
 * @param view - Optional grouping and field-order configuration.
 *
 * @returns Visible fields in view order and the names excluded from that view.
 */
// @terra-test-source docs.datatable.view-config.field-order
export function extractViewFieldOrder(
  schema: SchemaAttr[],
  view?: ViewCfg,
): { ordered: SchemaAttr[]; hidden: Set<string> } {
  const groups = coerceViewCfg(view).groups;
  if (!groups.length)
    return {
      ordered: schema.filter(
        // @terra-test-source docs.datatable.view-config.visible-fields
        (a): a is SchemaAttr & { name: string } => isNamed(a) && !a.hidden,
      ),
      hidden: new Set(
        schema.flatMap(
          // @terra-test-source docs.datatable.view-config.hidden-fields-without-view
          (a) => (isNamed(a) && a.hidden ? [a.name] : []),
        ),
      ),
    };
  const orderedNames = new Set(
    groups.flatMap(
      // @terra-test-source docs.datatable.view-config.ordered-group-fields
      (g) =>
        g.fields
          .map(
            // @terra-test-source docs.datatable.view-config.trim-field-name
            (f) => f.trim(),
          )
          .filter(Boolean),
    ),
  );
  return {
    ordered: Array.from(orderedNames).flatMap(
      // @terra-test-source docs.datatable.view-config.ordered-attributes
      (n) => {
        const attr = schema.find(
          // @terra-test-source docs.datatable.view-config.find-ordered-field
          (f): f is SchemaAttr & { name: string } => isNamed(f) && f.name === n,
        );
        return attr ? [attr] : [];
      },
    ),
    hidden: new Set(
      schema.flatMap(
        // @terra-test-source docs.datatable.view-config.hidden-fields
        (a) => (isNamed(a) && !orderedNames.has(a.name) ? [a.name] : []),
      ),
    ),
  };
}

/**
 * Reorders the schema and updates hidden flags to match a saved view.
 *
 * @param schema - Current schema field list.
 * @param view - Optional view configuration that defines visible order.
 *
 * @returns The schema arranged and marked according to the view.
 */
// @terra-test-source docs.datatable.view-config.apply-schema
export function applyViewToSchema(schema: SchemaAttr[], view?: ViewCfg): SchemaAttr[] {
  const { ordered, hidden } = extractViewFieldOrder(schema, view);
  if (!ordered.length && !hidden.size) return schema;
  const visible = new Set(
    ordered.flatMap(
      // @terra-test-source docs.datatable.view-config.visible-order-names
      (a) => (isNamed(a) ? [a.name] : []),
    ),
  );
  return [
    ...ordered.map(
      // @terra-test-source docs.datatable.view-config.unhide-ordered
      (a) => (isNamed(a) && a.hidden ? { ...a, hidden: false } : a),
    ),
    ...schema
      .filter(
        // @terra-test-source docs.datatable.view-config.not-ordered
        (a) => !isNamed(a) || !visible.has(a.name),
      )
      .map(
        // @terra-test-source docs.datatable.view-config.apply-hidden-state
        (a) =>
          !isNamed(a)
            ? a
            : hidden.has(a.name)
              ? a.hidden
                ? a
                : { ...a, hidden: true }
              : a.hidden
                ? { ...a, hidden: false }
                : a,
      ),
  ];
}

/**
 * Creates a unique identifier for a newly added view group.
 *
 * @returns A UUID when available, otherwise a randomly generated group id.
 */
// @terra-test-source docs.datatable.view-config.create-id
export const createId = (): string =>
  typeof crypto !== 'undefined' && isFn(crypto.randomUUID)
    ? crypto.randomUUID()
    : `grp_${Math.random().toString(36).slice(2, 10)}`;

/**
 * Applies schema aliases to a value, including aliases for empty values.
 *
 * @param val - Stored field value to display.
 * @param attr - Optional schema field containing display aliases.
 *
 * @returns The matching alias or a formatted representation of the value.
 */
// @terra-test-source docs.datatable.values.resolve-alias
export function res(val: unknown, attr?: SchemaAttr): string {
  if (val == null || val === '') return attr?.aliases?.['null'] ?? attr?.aliases?.[''] ?? '';
  const key = fmtVal(val);
  return attr?.aliases?.[key] ?? key;
}

/**
 * Resolves the label used for a schema field in the table UI.
 *
 * @param field - Schema attribute whose alias or path supplies the label.
 *
 * @returns The configured label, final path segment, or full field name.
 */
// @terra-test-source docs.datatable.fields.label
export const fieldLabel = (field: SchemaAttr): string =>
  field.aliases?.__label?.trim() || field.name.split('.').at(-1) || field.name;

/**
 * Compares strings using case-insensitive, numeric-aware locale ordering.
 *
 * @param first - Left string to compare.
 * @param second - Right string to compare.
 *
 * @returns A negative, zero, or positive value according to locale order.
 */
// @terra-test-source docs.datatable.sort.text
export const sortText = (first: string, second: string): number =>
  first.localeCompare(second, undefined, { sensitivity: 'base', numeric: true });

/**
 * Sorts schema fields by name without mutating the supplied array.
 *
 * @param fields - Schema fields to order.
 *
 * @returns A new array sorted by canonical field name.
 */
// @terra-test-source docs.datatable.sort.fields
export const sortFieldsByName = (fields: SchemaAttr[]): SchemaAttr[] =>
  [...fields].sort(
    // @terra-test-source docs.datatable.sort.field-comparator
    (f, s) => sortText(f.name, s.name),
  );

/**
 * Finds the preferred schema field corresponding to a column name.
 *
 * @param fields - Available schema fields.
 * @param name - Column name or parent path to resolve.
 *
 * @returns The marked preview field, first nested member, or exact match.
 */
// @terra-test-source docs.datatable.fields.preview
export function resPreviewField(
  fields: SchemaAttr[],
  name: string,
): (SchemaAttr & { name: string }) | undefined {
  const members = fields.filter(
    // @terra-test-source docs.datatable.fields.nested-members
    (f): f is SchemaAttr & { name: string } => isNamed(f) && f.name.startsWith(`${name}.`),
  );
  return (
    members.find(
      // @terra-test-source docs.datatable.fields.preview-member
      (f) => f.preview,
    ) ??
    members[0] ??
    fields.find(
      // @terra-test-source docs.datatable.fields.exact-match
      (f): f is SchemaAttr & { name: string } => isNamed(f) && f.name === name,
    )
  );
}

/**
 * Extracts record rows from serialized data, arrays, or common export envelopes.
 *
 * @param payload - Candidate JSON string, record list, or wrapper object.
 *
 * @returns Cloned object records; unsupported or malformed values yield an empty list.
 */
// @terra-test-source docs.datatable.records.coerce
export function coerceRecords(payload: unknown): Record<string, unknown>[] {
  if (isString(payload)) {
    try {
      return coerceRecords(JSON.parse(payload));
    } catch {
      return [];
    }
  }
  if (Array.isArray(payload))
    return payload.filter(isRecord).map(
      // @terra-test-source docs.datatable.records.clone-row
      (e) => deepClone(e),
    );
  if (!isRecord(payload)) return [];
  return payload.updates !== undefined
    ? coerceRecords(payload.updates)
    : payload.d !== undefined
      ? coerceRecords(payload.d)
      : [deepClone(payload)];
}

/**
 * Parses query text and retains only structurally valid filter tokens.
 *
 * @param text - Raw query text entered by the user.
 *
 * @returns AND and OR clauses in their original query order.
 */
// @terra-test-source docs.datatable.filter.parse
export function parse(text: string): { and: FilterToken[]; or: FilterToken[] } {
  const parsed = parseFilterQuery(text);
  return {
    and: parsed.and.filter(isFilterToken),
    or: parsed.or.filter(isFilterToken),
  };
}

/**
 * Reads a row's sortable value from a computed accessor or field path.
 *
 * @param record - Row whose value is read.
 * @param col - Field path used when no computed accessor is available.
 * @param accessor - Optional column with a computed value callback.
 *
 * @returns The resolved value used by the sort comparator.
 */
// @terra-test-source docs.datatable.table-sort.resolve-value
function getSortVal(record: DataRecord, col: string, accessor?: TableCol): unknown {
  return accessor && getAccessor(accessor)
    ? getAccessor(accessor)!(record, 0)
    : getPath(record, col);
}

/*//////////////////////////////////////////////////
HOOKS
//////////////////////////////////////////////////*/

/**
 * Applies the shared query, schema aliases, and requested sort order to table rows.
 *
 * @param data - Rows before filtering and sorting.
 * @param sort - TanStack sort state used when the query has no inline sort.
 * @param schema - Field metadata for path resolution, aliases, and typed ordering.
 * @param cols - Optional column accessors that define computed cell values.
 * @param filter - Per-instance filter text combined with the shared query.
 *
 * @returns A filtered and sorted row array without mutating the input data.
 */
// @terra-test-source docs.datatable.table-sort.pipeline
export function useTablePipeline(
  data: DataRecord[],
  sort: SortingState,
  schema: SchemaAttr[],
  cols: TableCol[] = [],
  filter = '',
): DataRecord[] {
  const query = useStore($filters).query ?? '';
  return useMemo(
    // @terra-test-source docs.datatable.table-sort.memoized-pipeline
    () => {
      const activeQuery = [query, filter].filter(Boolean).join(' ').trim();
      const parsed = parseFilterQuery(stripInlineSort(activeQuery));
      const fields = new Map(
        schema.flatMap(
          // @terra-test-source docs.datatable.table-sort.index-schema-fields
          (f) => (isNamed(f) ? [[f.name.toLowerCase(), f] as const] : []),
        ),
      );
      const filtered =
        parsed.and.length || parsed.or.length
          ? applyFilter(
              data,
              parsed,
              // @terra-test-source docs.datatable.table-sort.resolve-filter-key
              (record, key) => {
                const direct = getPath(record, fields.get(key.toLowerCase())?.name ?? key);
                const fallback = Object.keys(record).find(
                  // @terra-test-source docs.datatable.table-sort.find-record-key
                  (n) => n.toLowerCase() === key.toLowerCase(),
                );
                return direct !== undefined ? direct : fallback ? record[fallback] : undefined;
              },
              // @terra-test-source docs.datatable.table-sort.resolve-filter-alias
              (val, key) =>
                fields.get(key.toLowerCase())?.aliases?.[val == null ? 'null' : fmtVal(val)] ?? val,
            )
          : data;
      const active = extractInlineSorts(activeQuery);
      const order = active.length ? active : sort;
      if (!order.length) return filtered;
      const rules = order.map(
        // @terra-test-source docs.datatable.table-sort.build-rules
        (i) => ({
          ...i,
          accessor: cols.find(
            // @terra-test-source docs.datatable.table-sort.find-column-accessor
            (c) => c.id === i.id || getAccessorKey(c) === i.id,
          ),
          field: resPreviewField(schema, i.id) ?? fields.get(i.id.toLowerCase()),
          mode: 'mode' in i ? i.mode : undefined,
        }),
      );
      return [...filtered].sort(
        // @terra-test-source docs.datatable.table-sort.compare-records
        (l, r) => {
          for (const { accessor, desc, field, id, mode } of rules) {
            const col = field?.name ?? accessor?.id ?? id;
            const a = getSortVal(l, col, accessor);
            const b = getSortVal(r, col, accessor);
            if (mode === 'has') {
              const x = !(a == null || a === '');
              if (x !== !(b == null || b === '')) return x ? -1 : 1;
              continue;
            }
            if (field?.type === 'date') {
              const x = a ? Date.parse(fmtVal(a)) : Number.NaN;
              const y = b ? Date.parse(fmtVal(b)) : Number.NaN;
              const xDefined = !Number.isNaN(x);
              const yDefined = !Number.isNaN(y);
              if (xDefined !== yDefined) return xDefined ? -1 : 1;
              if (xDefined && yDefined && x !== y) return desc ? y - x : x - y;
              continue;
            }
            const result = (
              // @terra-test-source docs.datatable.table-sort.compare-values
              () => {
                const x = Number(isNumber(a) ? a : fmtVal(a));
                const y = Number(isNumber(b) ? b : fmtVal(b));
                return field?.type === 'number' || (!Number.isNaN(x) && !Number.isNaN(y))
                  ? x - y
                  : res(a, field).localeCompare(res(b, field));
              }
            )();
            if (result) return desc ? -result : result;
          }
          return 0;
        },
      );
    },
    [cols, data, filter, query, schema, sort],
  );
}

/**
 * Formats values for comparisons while excluding unserializable placeholders.
 *
 * @param val - Value to normalize for display or matching.
 *
 * @returns A stable text value, or an empty string for unsupported sentinels.
 */
// @terra-test-source docs.datatable.values.to-string
export function toStr(val: unknown): string {
  const text = fmtVal(val);
  return text === '[unserializable]' || text === '[unknown]' ? '' : text;
}

/**
 * Parses supported scalar and object values as dates.
 *
 * @param val - Candidate date, timestamp, or date string.
 *
 * @returns A valid `Date`, or `null` when conversion fails.
 */
// @terra-test-source docs.datatable.values.to-date
export function toDate(val: unknown): Date | null {
  const date =
    val == null
      ? null
      : val instanceof Date
        ? val
        : validType(['number', 'bigint'], val)
          ? new Date(Number(val))
          : isString(val)
            ? new Date(val)
            : typeof val === 'object'
              ? new Date(toStr(val))
              : null;
  return date && !Number.isNaN(date.valueOf()) ? date : null;
}

/**
 * Narrows a schema attribute to one with a non-empty field name.
 *
 * @param attr - Schema attribute to validate.
 *
 * @returns Whether `name` is a non-empty string.
 */
// @terra-test-source docs.datatable.schema.named-field
export function isNamed(attr: SchemaAttr): attr is SchemaAttr & { name: string } {
  return isString(attr.name) && attr.name.length > 0;
}

/**
 * Writes a value into a record path, creating intermediate objects as needed.
 *
 * @param tgt - Mutable record receiving the value.
 * @param path - Dot-separated field path.
 * @param val - Value assigned at the final path segment.
 */
// @terra-test-source docs.datatable.records.assign-nested-value
export function assignNestedVal(tgt: DataRecord, path: string, val: unknown): void {
  const keys = path.split('.').filter(Boolean);
  if (!keys.length) return;
  let node: Record<string, unknown> = tgt;
  keys.forEach(
    // @terra-test-source docs.datatable.records.assign-path-segments
    (k, i) => {
      if (i === keys.length - 1) node[k] = val;
      else
        node =
          typeof node[k] === 'object' && node[k] !== null && !Array.isArray(node[k])
            ? (node[k] as Record<string, unknown>)
            : ((node[k] = {}), node[k] as Record<string, unknown>);
    },
  );
}

/**
 * Adds source mappings, defaults, overrides, and merge-key metadata to fields.
 *
 * @param configuration - Current interface definition.
 *
 * @returns A schema snapshot enriched with source-specific configuration.
 */
// @terra-test-source docs.datatable.schema.snapshot
export function buildSchemaSnapshot(configuration: InterfaceCfg): SchemaAttr[] {
  return configuration.fields.map(
    // @terra-test-source docs.datatable.schema.snapshot-field
    (f) => {
      const transforms = { ...(f.transforms ?? {}) };
      const srcs: Record<
        string,
        { mode: MergeMode; mergeKey?: boolean; default?: string; override?: string }
      > = {};
      configuration.sources.forEach(
        // @terra-test-source docs.datatable.schema.snapshot-source
        (s) => {
          const mapping = s.mapping[f.name];
          if (mapping) transforms[s.id] = mapping;
          else delete transforms[s.id];
          if (
            (s.mergeKey || configuration.mergeKey) === f.name ||
            s.defaults?.[f.name] ||
            s.overrides?.[f.name]
          )
            srcs[s.id] = {
              mode: s.mergeMode,
              ...((s.mergeKey || configuration.mergeKey) === f.name && { mergeKey: true }),
              ...(s.defaults?.[f.name] && { default: s.defaults[f.name] }),
              ...(s.overrides?.[f.name] && { override: s.overrides[f.name] }),
            };
        },
      );
      const next: SchemaAttr = { ...f, transforms };
      if (Object.keys(srcs).length) return { ...next, sources: srcs };
      if ('sources' in next) delete (next as unknown as Record<string, unknown>).sources;
      return next;
    },
  );
}

/**
 * Builds minimal patches for changed rows, honoring field persistence rules.
 *
 * @param data - Current rows being saved.
 * @param original - Baseline rows used to detect changed values.
 * @param schema - Fields eligible for comparison and persistence.
 * @param mergeKey - Optional key copied into each emitted patch.
 * @param persist - Optional per-field predicate that excludes transient fields.
 *
 * @returns New rows and changed-row patches; unchanged rows are omitted.
 */
// @terra-test-source docs.datatable.records.compute-updates
export function computeRecordUpdates({
  data,
  original,
  schema,
  mergeKey,
  persist,
}: RecordDiffOpts): DataRecord[] {
  const originalById = new Map(
    original.map(
      // @terra-test-source docs.datatable.records.index-original-rows
      (r) => [r._id, r] as const,
    ),
  );
  return data.flatMap(
    // @terra-test-source docs.datatable.records.compute-updates-row
    (c) => {
      const baseline = originalById.get(c._id);
      if (!baseline) return [c];
      const patch: DataRecord = { _id: c._id };
      schema.forEach(
        // @terra-test-source docs.datatable.records.compute-updates-field
        (a) => {
          if (!isNamed(a)) return;
          if (persist && !persist(c, a)) return;
          const next = getPath(c, a.name);
          if (JSON.stringify(next) === JSON.stringify(getPath(baseline, a.name))) return;
          assignNestedVal(patch, a.name, next);
        },
      );
      if (Object.keys(patch).length === 1) return [];
      if (mergeKey) assignNestedVal(patch, mergeKey, getPath(c, mergeKey));
      return [patch];
    },
  );
}

/**
 * Applies updates to local rows, appending records that are not already present.
 *
 * @param local - Existing local records to preserve.
 * @param updates - Changed or newly created records to merge.
 *
 * @returns A cloned local layer containing the updates.
 */
// @terra-test-source docs.datatable.records.merge-local
export function mergeLocalRecords(local: DataRecord[], updates: DataRecord[]): DataRecord[] {
  const rows = local.map(
    // @terra-test-source docs.datatable.records.clone-local-row
    (r) => deepClone(r),
  );
  updates.forEach(
    // @terra-test-source docs.datatable.records.merge-update
    (u) => {
      const index = rows.findIndex(
        // @terra-test-source docs.datatable.records.find-merged-row
        (r) => r._id === u._id,
      );
      if (index === -1) {
        rows.push(deepClone(u));
        return;
      }
      rows[index] = { ...rows[index], ...deepClone(u) };
    },
  );
  return rows;
}

/**
 * Preserves unique ids and assigns increasing numeric ids to missing or duplicate ones.
 *
 * @param records - Rows that will be included in the exported local dataset.
 *
 * @returns Cloned records with unique, non-empty identifiers.
 */
// @terra-test-source docs.datatable.records.normalize-ids
export function normRecordIds(records: DataRecord[]): DataRecord[] {
  const state = {
    value: records.reduce(
      // @terra-test-source docs.datatable.records.max-numeric-id
      (m, r) =>
        isString(r._id) && HygieneRegex.DIGITS_ONLY_REGEX().test(r._id)
          ? Math.max(m, Number(r._id))
          : m,
      0,
    ),
  };
  const used = new Set<string>();
  return records.map(
    // @terra-test-source docs.datatable.records.normalize-id
    (r) => {
      const next = deepClone(r);
      const id = trimmed(next._id);
      if (id && !used.has(id)) {
        used.add(id);
        next._id = id;
        return next;
      }
      do state.value += 1;
      while (used.has(String(state.value)));
      next._id = String(state.value);
      used.add(next._id);
      return next;
    },
  );
}

/**
 * Builds an export snapshot containing schema, updates, local rows, UI, and interface data.
 *
 * @param configuration - Current interface state and source definitions.
 * @param data - Current rows used to derive the update set.
 * @param original - Baseline rows used for change detection.
 * @param local - Optional local dataset merged with the updates.
 * @param ui - Persisted filter and column settings.
 * @param schema - Optional effective schema, falling back to configured fields.
 * @param persist - Optional predicate controlling which fields are exported.
 *
 * @returns The complete export bundle consumed by callbacks and download controls.
 */
// @terra-test-source docs.datatable.records.create-export
export function createInterfaceExport({
  configuration,
  data,
  original,
  local,
  ui,
  schema,
  persist,
}: InterfaceExportOpts): InterfaceExportBundle {
  const snapshot = buildSchemaSnapshot(configuration);
  const updates = computeRecordUpdates({
    data,
    original,
    schema: schema?.length ? schema : configuration.fields,
    mergeKey: configuration.mergeKey,
    persist,
  });
  return {
    schema: snapshot,
    updates,
    ...(local ? { local: normRecordIds(mergeLocalRecords(local, updates)) } : {}),
    ui: deepClone(ui),
    interface: { ...deepClone(configuration), fields: snapshot },
  };
}

// hygiene-ignore single-use -- Keep visible-cell validation as a reusable type guard before reading TanStack rows.
/**
 * Narrows an unknown value to a TanStack row with visible-cell access.
 *
 * @param row - Candidate value to inspect.
 *
 * @returns Whether the candidate has a callable visible-cell accessor.
 */
// @terra-test-source docs.datatable.rows.visible-cell-guard
function hasVisibleCells(
  row: unknown,
): row is TableRow & { getVisibleCells: () => TableRowCell[] } {
  return isRecord(row) && isFn(row.getVisibleCells);
}

/**
 * Reads visible cells from a row when the row model exposes that method.
 *
 * @param row - Optional TanStack row to inspect.
 *
 * @returns Visible cells, or an empty list for an absent or incompatible row.
 */
// @terra-test-source docs.datatable.rows.extract-visible-cells
export function extractVisibleCells(row: TableRow | null | undefined): TableRowCell[] {
  return hasVisibleCells(row) ? row.getVisibleCells() : [];
}

/**
 * Produces leaf paths for object values, using the first array element as the shape.
 *
 * @param tgt - Object whose nested fields are enumerated.
 * @param prefix - Path accumulated by a recursive call.
 *
 * @returns Dot-separated paths to leaf fields.
 */
// @terra-test-source docs.datatable.records.extract-paths
export function extract(tgt: unknown, prefix = ''): string[] {
  if (!tgt || typeof tgt !== 'object') return [];
  if (Array.isArray(tgt)) return tgt.length ? extract(tgt[0], prefix ? `${prefix}.0` : '0') : [];
  return Object.entries(tgt).flatMap(
    // @terra-test-source docs.datatable.records.extract-child-paths
    ([k, v]) =>
      typeof v === 'object' && v
        ? extract(v, prefix ? `${prefix}.${k}` : k)
        : [prefix ? `${prefix}.${k}` : k],
  );
}

/**
 * Applies type-specific validation for schema types with additional constraints.
 *
 * @param val - Candidate value entered for the field.
 * @param type - Schema type that determines which validation applies.
 *
 * @returns Whether the value satisfies the applicable constraint.
 */
// @terra-test-source docs.datatable.fields.validation
export function valid(val: unknown, type: SchemaAttr['type']): boolean {
  return !val
    ? true
    : type === 'phone'
      ? PHONE_PATTERN.test(fmtVal(val))
      : type === 'url'
        ? LINK_PATTERN.test(fmtVal(val))
        : true;
}
