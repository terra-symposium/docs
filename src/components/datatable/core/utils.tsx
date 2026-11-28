/**
 * astro/src/pages/docs/custom/datatable/core/utils.tsx
 * Helpers for the data table.
 */

/* eslint-disable react-refresh/only-export-components */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
// prettier-ignore
import { applyFilter, collectUniqueValues, deepClone, extractInlineSort, extractInlineSorts, formatValue, getPath, isFilterToken, parseFilterQuery, setPath, stripInlineSort, toBoolean, } from './shared.js';
import { useStore } from '@nanostores/react';
// prettier-ignore
import { isBoolean, isFunction, isNumber, isRecord, isString, trimmed, validateType } from './guards.js';
import { map } from 'nanostores';
import { useMemo } from 'react';
// types
import type { FilterToken } from './shared.js';
// prettier-ignore
import type { CacheBucket, CacheRecord, DataRecord, DataTablePersistedUi, FilterState, InterfaceConfig, InterfaceExportBundle, InterfaceExportOptions, MergeMode, PatchBundle, RecordDiffOptions, SchemaAttribute, TableColumn, TableRow, TableRowCell, ViewConfig, } from './types.js';
import type { SortingState } from '@tanstack/react-table';
import type { MapStore } from 'nanostores';

export {
  applyFilter,
  collectUniqueValues,
  deepClone,
  extractInlineSort,
  extractInlineSorts,
  formatValue,
  getPath as get,
  parseFilterQuery,
  setPath as setDeep,
  stripInlineSort,
  toBoolean,
};

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

export type {
  AttributeType,
  CacheBucket,
  CacheRecord,
  DataRecord,
  DataSource,
  DataTablePersistedUi,
  EditorField,
  FieldOption,
  FilterState,
  InterfaceConfig,
  InterfaceExportBundle,
  InterfaceExportOptions,
  MergeMode,
  PatchBundle,
  RecordDiffOptions,
  SchemaAttribute,
  SourceGroups,
  SubEditorProps,
  TableColumn,
  TableMeta,
  TableRow,
  TableRowCell,
  TagsOption,
  ViewConfig,
} from './types.js';

// SCHEMA TYPES
/** Supported schema attribute types. */
export const ATTRIBUTE_TYPES = [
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

/** Returns `true` when a cache bucket is a patch bundle. */
export const isPatchBundle = (value: unknown): value is PatchBundle =>
  isRecord(value) && Array.isArray(value.updates);

/** Extracts row data from a cache bucket. */
export const extractRows = (bucket: CacheBucket | undefined): unknown[] =>
  Array.isArray(bucket) ? bucket : isPatchBundle(bucket) ? bucket.updates : [];

/** Resolves cache rows and an optional patch bundle. */
export const resolveCacheBucket = (
  bucket: CacheBucket | undefined,
): { rows: unknown[]; bundle: PatchBundle | null } => ({
  rows: extractRows(bucket),
  bundle: isPatchBundle(bucket) ? bucket : null,
});

/** Writes rows back into a cache bucket. */
export const assignCacheRows = (bucket: CacheBucket | undefined, rows: unknown[]): CacheBucket =>
  isPatchBundle(bucket) ? { ...bucket, updates: rows } : rows;

/** Removes a top-level key from a record. */
export function omitRecordKey<T extends Record<string, unknown>>(record: T, key: string): T {
  const { [key]: removed, ...rest } = record;
  void removed;
  return rest as T;
}

/** Renames a top-level key on a record. */
export function renameRecordKey(
  record: Record<string, unknown>,
  key: string,
  nextKey: string,
): Record<string, unknown> {
  return { ...omitRecordKey(record, key), [nextKey]: record[key] };
}

/** Replaces or removes the source key mapped by a field. */
export function replaceMappingValue(
  mapping: Record<string, string>,
  key: string,
  nextKey?: string,
): Record<string, string> {
  const field = Object.keys(mapping).find((name) => mapping[name] === key);
  return !field
    ? mapping
    : nextKey
      ? { ...mapping, [field]: nextKey }
      : omitRecordKey(mapping, field);
}

/** Replaces or removes a value in a unique string list. */
export function replaceListValue(
  values: string[] | undefined,
  value: string,
  nextValue?: string,
): string[] {
  const next = new Set(values ?? []);
  next.delete(value);
  if (nextValue) next.add(nextValue);
  return Array.from(next);
}

/*//////////////////////////////////////////////////
STORES
//////////////////////////////////////////////////*/

/** Shared filter state for DataTable instances. */
export const $filters = map<FilterState>({});

/** Creates an interface config store. */
export const createInterfaceStore = (config: InterfaceConfig): MapStore<InterfaceConfig> =>
  map<InterfaceConfig>(config);

/** Creates a cache store. */
export const createCacheStore = (cache: CacheRecord = {}): MapStore<CacheRecord> =>
  map<CacheRecord>(cache);

/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

const PHONE_PATTERN = /^[\d\s\-+()]*$/;
const LINK_PATTERN = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/;

/*//////////////////////////////////////////////////
UTILITIES
//////////////////////////////////////////////////*/

/** Downloads JSON in the browser. */
export function download(data: unknown, name: string): void {
  Object.assign(document.createElement('a'), {
    href: `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`,
    download: name,
  }).click();
}

/** Coerces loose values to strings. */
export function toTrimmedString(
  value: unknown,
  options: { preserveWhitespace?: boolean } = {},
): string {
  return isString(value) || isNumber(value) || isBoolean(value) || typeof value === 'bigint'
    ? options.preserveWhitespace
      ? String(value)
      : String(value).trim()
    : '';
}

/** Returns an accessor key when a column reads directly from a record path. */
export function getAccessorKey(column: TableColumn): string | null {
  return 'accessorKey' in column && isString(column.accessorKey) ? column.accessorKey : null;
}

/** Returns an accessor function when a column computes its value. */
export function getAccessor(
  column: TableColumn,
): ((row: DataRecord, index: number) => unknown) | null {
  return 'accessorFn' in column && isFunction(column.accessorFn)
    ? (column.accessorFn as (row: DataRecord, index: number) => unknown)
    : null;
}

/** Returns `true` when a column can resolve a value without schema fallback. */
export const hasAccessor = (column: TableColumn): boolean =>
  Boolean(getAccessor(column) || getAccessorKey(column));

/** Merges an optional draft into a base record. */
export function normalizeDraft(base: DataRecord, input?: DataRecord): DataRecord {
  return !input
    ? base
    : {
        ...base,
        ...input,
        _id: trimmed(input._id) || base._id,
      };
}

/** Coerces saved UI state into a safe persisted snapshot. */
export function coerceUi(source: unknown): DataTablePersistedUi {
  const ui = isRecord(source) ? source : {};
  const columns = isRecord(ui.columns) ? ui.columns : isRecord(ui.cols) ? ui.cols : {};
  return {
    filter: isString(ui.filter) ? ui.filter : '',
    columns: {
      order: Array.isArray(columns.order)
        ? columns.order.filter((value): value is string => !!trimmed(value))
        : [],
      sizing: Object.fromEntries(
        Object.entries(isRecord(columns.sizing) ? columns.sizing : {}).filter(
          ([, value]) => isNumber(value) && Number.isFinite(value),
        ),
      ) as Record<string, number>,
      visibility: Object.fromEntries(
        Object.entries(isRecord(columns.visibility) ? columns.visibility : {}).filter(([, value]) =>
          isBoolean(value),
        ) as [string, boolean][],
      ),
    },
  };
}

/** Empty fallback view config. */
export const EMPTY_VIEW_CONFIG: ViewConfig = { groups: [] };

/** Coerces raw view config into a safe shape. */
export function coerceViewConfig(source: unknown): ViewConfig {
  const groups = Array.isArray(source) ? source : isRecord(source) ? source.groups : null;
  return !Array.isArray(groups)
    ? EMPTY_VIEW_CONFIG
    : {
        groups: groups.flatMap((group, index) => {
          if (!isRecord(group)) return [];
          const fields = Array.isArray(group.fields)
            ? group.fields.filter((field): field is string => isString(field))
            : [];
          const label = isString(group.label)
            ? group.label
            : isString(group.header)
              ? group.header
              : '';
          return [
            {
              id: trimmed(group.id) || label || `group_${index + 1}`,
              label: label.trim() || 'Group',
              fields: Array.from(new Set(fields)),
            },
          ];
        }),
      };
}

/** Returns ordered visible fields and hidden field names for a view. */
export function extractViewFieldOrder(
  schema: SchemaAttribute[],
  view?: ViewConfig,
): { ordered: SchemaAttribute[]; hidden: Set<string> } {
  const groups = coerceViewConfig(view).groups;
  if (!groups.length)
    return {
      ordered: schema.filter(
        (attribute): attribute is SchemaAttribute & { name: string } =>
          isNamed(attribute) && !attribute.hidden,
      ),
      hidden: new Set(
        schema.flatMap((attribute) =>
          isNamed(attribute) && attribute.hidden ? [attribute.name] : [],
        ),
      ),
    };
  const orderedNames = new Set(
    groups.flatMap((group) => group.fields.map((field) => field.trim()).filter(Boolean)),
  );
  return {
    ordered: Array.from(orderedNames).flatMap((name) => {
      const attribute = schema.find(
        (field): field is SchemaAttribute & { name: string } =>
          isNamed(field) && field.name === name,
      );
      return attribute ? [attribute] : [];
    }),
    hidden: new Set(
      schema.flatMap((attribute) =>
        isNamed(attribute) && !orderedNames.has(attribute.name) ? [attribute.name] : [],
      ),
    ),
  };
}

/** Applies a view config to schema ordering and hidden flags. */
export function applyViewToSchema(schema: SchemaAttribute[], view?: ViewConfig): SchemaAttribute[] {
  const { ordered, hidden } = extractViewFieldOrder(schema, view);
  if (!ordered.length && !hidden.size) return schema;
  const visible = new Set(
    ordered.flatMap((attribute) => (isNamed(attribute) ? [attribute.name] : [])),
  );
  return [
    ...ordered.map((attribute) =>
      isNamed(attribute) && attribute.hidden ? { ...attribute, hidden: false } : attribute,
    ),
    ...schema
      .filter((attribute) => !isNamed(attribute) || !visible.has(attribute.name))
      .map((attribute) =>
        !isNamed(attribute)
          ? attribute
          : hidden.has(attribute.name)
            ? attribute.hidden
              ? attribute
              : { ...attribute, hidden: true }
            : attribute.hidden
              ? { ...attribute, hidden: false }
              : attribute,
      ),
  ];
}

/** Creates a stable view group id. */
export const createId = (): string =>
  typeof crypto !== 'undefined' && isFunction(crypto.randomUUID)
    ? crypto.randomUUID()
    : `grp_${Math.random().toString(36).slice(2, 10)}`;

/** Resolves a display label for a value. */
export function resolve(value: unknown, attribute?: SchemaAttribute): string {
  if (value == null || value === '')
    return attribute?.aliases?.['null'] ?? attribute?.aliases?.[''] ?? '';
  const key = formatValue(value);
  return attribute?.aliases?.[key] ?? key;
}

/** Resolves a schema field label. */
export const fieldLabel = (field: SchemaAttribute): string =>
  field.aliases?.__label?.trim() || field.name.split('.').at(-1) || field.name;

/** Returns a locale-aware alphabetical sort order for strings. */
export const sortText = (first: string, second: string): number =>
  first.localeCompare(second, undefined, { sensitivity: 'base', numeric: true });

/** Returns schema fields sorted by canonical name. */
export const sortFieldsByName = (fields: SchemaAttribute[]): SchemaAttribute[] =>
  [...fields].sort((first, second) => sortText(first.name, second.name));

/** Resolves the field used to preview or sort a column. */
export function resolvePreviewField(
  fields: SchemaAttribute[],
  name: string,
): (SchemaAttribute & { name: string }) | undefined {
  const members = fields.filter(
    (field): field is SchemaAttribute & { name: string } =>
      isNamed(field) && field.name.startsWith(`${name}.`),
  );
  return (
    members.find((field) => field.preview) ??
    members[0] ??
    fields.find(
      (field): field is SchemaAttribute & { name: string } => isNamed(field) && field.name === name,
    )
  );
}

/** Coerces loose payloads into record arrays. */
export function coerceRecords(payload: unknown): Record<string, unknown>[] {
  if (isString(payload)) {
    try {
      return coerceRecords(JSON.parse(payload));
    } catch {
      return [];
    }
  }
  if (Array.isArray(payload)) return payload.filter(isRecord).map((entry) => deepClone(entry));
  if (!isRecord(payload)) return [];
  return payload.updates !== undefined
    ? coerceRecords(payload.updates)
    : payload.d !== undefined
      ? coerceRecords(payload.d)
      : [deepClone(payload)];
}

/** Parses a filter query into AND and OR tokens. */
export function parse(text: string): { and: FilterToken[]; or: FilterToken[] } {
  const parsed = parseFilterQuery(text);
  return {
    and: parsed.and.filter(isFilterToken),
    or: parsed.or.filter(isFilterToken),
  };
}

/** Resolves a sortable value from an accessor or record path. */
function getSortValue(record: DataRecord, column: string, accessor?: TableColumn): unknown {
  return accessor && getAccessor(accessor)
    ? getAccessor(accessor)!(record, 0)
    : getPath(record, column);
}

/*//////////////////////////////////////////////////
HOOKS
//////////////////////////////////////////////////*/

/** Filters and sorts table data. */
export function useTablePipeline(
  data: DataRecord[],
  sort: SortingState,
  schema: SchemaAttribute[],
  columns: TableColumn[] = [],
  filter = '',
): DataRecord[] {
  const query = useStore($filters).query ?? '';
  return useMemo(() => {
    const activeQuery = [query, filter].filter(Boolean).join(' ').trim();
    const parsed = parseFilterQuery(stripInlineSort(activeQuery));
    const fields = new Map(
      schema.flatMap((field) =>
        isNamed(field) ? [[field.name.toLowerCase(), field] as const] : [],
      ),
    );
    const filtered =
      parsed.and.length || parsed.or.length
        ? applyFilter(
            data,
            parsed,
            (record, key) => {
              const direct = getPath(record, fields.get(key.toLowerCase())?.name ?? key);
              const fallback = Object.keys(record).find(
                (name) => name.toLowerCase() === key.toLowerCase(),
              );
              return direct !== undefined ? direct : fallback ? record[fallback] : undefined;
            },
            (value, key) =>
              fields.get(key.toLowerCase())?.aliases?.[
                value == null ? 'null' : formatValue(value)
              ] ?? value,
          )
        : data;
    const active = extractInlineSorts(activeQuery);
    const order = active.length ? active : sort;
    if (!order.length) return filtered;
    const rules = order.map((item) => ({
      ...item,
      accessor: columns.find(
        (column) => column.id === item.id || getAccessorKey(column) === item.id,
      ),
      field: resolvePreviewField(schema, item.id) ?? fields.get(item.id.toLowerCase()),
      mode: 'mode' in item ? item.mode : undefined,
    }));
    return [...filtered].sort((left, right) => {
      for (const { accessor, desc, field, id, mode } of rules) {
        const column = field?.name ?? accessor?.id ?? id;
        const a = getSortValue(left, column, accessor);
        const b = getSortValue(right, column, accessor);
        if (mode === 'has') {
          const x = !(a == null || a === '');
          const y = !(b == null || b === '');
          if (x !== y) return x ? -1 : 1;
          continue;
        }
        if (field?.type === 'date') {
          const x = a ? Date.parse(formatValue(a)) : Number.NaN;
          const y = b ? Date.parse(formatValue(b)) : Number.NaN;
          const xDefined = !Number.isNaN(x);
          const yDefined = !Number.isNaN(y);
          if (xDefined !== yDefined) return xDefined ? -1 : 1;
          if (xDefined && yDefined && x !== y) return desc ? y - x : x - y;
          continue;
        }
        const result = (() => {
          const x = Number(isNumber(a) ? a : formatValue(a));
          const y = Number(isNumber(b) ? b : formatValue(b));
          return field?.type === 'number' || (!Number.isNaN(x) && !Number.isNaN(y))
            ? x - y
            : resolve(a, field).localeCompare(resolve(b, field));
        })();
        if (result) return desc ? -result : result;
      }
      return 0;
    });
  }, [columns, data, filter, query, schema, sort]);
}

/** Coerces a value into a stable string. */
export function toStr(value: unknown): string {
  const text = formatValue(value);
  return text === '[unserializable]' || text === '[unknown]' ? '' : text;
}

/** Coerces a value into a valid `Date`. */
export function toDate(value: unknown): Date | null {
  const date =
    value == null
      ? null
      : value instanceof Date
        ? value
        : validateType(['number', 'bigint'], value)
          ? new Date(Number(value))
          : isString(value)
            ? new Date(value)
            : typeof value === 'object'
              ? new Date(toStr(value))
              : null;
  return date && !Number.isNaN(date.valueOf()) ? date : null;
}

/** Returns `true` when a schema field has a name. */
export function isNamed(attr: SchemaAttribute): attr is SchemaAttribute & { name: string } {
  return isString(attr.name) && attr.name.length > 0;
}

/** Assigns a nested value using dot notation. */
export function assignNestedValue(target: DataRecord, path: string, value: unknown): void {
  const keys = path.split('.').filter(Boolean);
  if (!keys.length) return;
  let node: Record<string, unknown> = target;
  keys.forEach((key, index) => {
    if (index === keys.length - 1) node[key] = value;
    else
      node =
        typeof node[key] === 'object' && node[key] !== null && !Array.isArray(node[key])
          ? (node[key] as Record<string, unknown>)
          : ((node[key] = {}), node[key] as Record<string, unknown>);
  });
}

/** Builds schema with source metadata. */
export function buildSchemaSnapshot(configuration: InterfaceConfig): SchemaAttribute[] {
  return configuration.fields.map((field) => {
    const transforms = { ...(field.transforms ?? {}) };
    const sources: Record<
      string,
      { mode: MergeMode; mergeKey?: boolean; default?: string; override?: string }
    > = {};
    configuration.sources.forEach((source) => {
      const mapping = source.mapping[field.name];
      if (mapping) transforms[source.id] = mapping;
      else delete transforms[source.id];
      if (
        (source.mergeKey || configuration.mergeKey) === field.name ||
        source.defaults?.[field.name] ||
        source.overrides?.[field.name]
      )
        sources[source.id] = {
          mode: source.mergeMode,
          ...((source.mergeKey || configuration.mergeKey) === field.name && { mergeKey: true }),
          ...(source.defaults?.[field.name] && { default: source.defaults[field.name] }),
          ...(source.overrides?.[field.name] && { override: source.overrides[field.name] }),
        };
    });
    const next: SchemaAttribute = { ...field, transforms };
    if (Object.keys(sources).length) return { ...next, sources };
    if ('sources' in next) delete (next as unknown as Record<string, unknown>).sources;
    return next;
  });
}

/** Computes the minimal update set for changed records. */
export function computeRecordUpdates({
  data,
  original,
  schema,
  mergeKey,
  persist,
}: RecordDiffOptions): DataRecord[] {
  const originalById = new Map(original.map((record) => [record._id, record] as const));
  return data.flatMap((current) => {
    const baseline = originalById.get(current._id);
    if (!baseline) return [current];
    const patch: DataRecord = { _id: current._id };
    schema.forEach((attribute) => {
      if (!isNamed(attribute)) return;
      if (persist && !persist(current, attribute)) return;
      const next = getPath(current, attribute.name);
      if (JSON.stringify(next) === JSON.stringify(getPath(baseline, attribute.name))) return;
      assignNestedValue(patch, attribute.name, next);
    });
    if (Object.keys(patch).length === 1) return [];
    if (mergeKey) assignNestedValue(patch, mergeKey, getPath(current, mergeKey));
    return [patch];
  });
}

/** Applies record updates onto an existing local JSON layer. */
export function mergeLocalRecords(local: DataRecord[], updates: DataRecord[]): DataRecord[] {
  const rows = local.map((row) => deepClone(row));
  updates.forEach((update) => {
    const index = rows.findIndex((row) => row._id === update._id);
    if (index === -1) {
      rows.push(deepClone(update));
      return;
    }
    rows[index] = { ...rows[index], ...deepClone(update) };
  });
  return rows;
}

/** Rewrites duplicate or missing ids so exported JSON stays valid. */
export function normalizeRecordIds(records: DataRecord[]): DataRecord[] {
  const start = records.reduce(
    (max, record) =>
      isString(record._id) && /^\d+$/.test(record._id) ? Math.max(max, Number(record._id)) : max,
    0,
  );
  const state = { value: start };
  const used = new Set<string>();
  return records.map((record) => {
    const next = deepClone(record);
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
  });
}

/** Creates an export bundle for the current interface state. */
export function createInterfaceExport({
  configuration,
  data,
  original,
  local,
  ui,
  schema,
  persist,
}: InterfaceExportOptions): InterfaceExportBundle {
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
    ...(local ? { local: normalizeRecordIds(mergeLocalRecords(local, updates)) } : {}),
    ui: deepClone(ui),
    interface: { ...deepClone(configuration), fields: snapshot },
  };
}

/** Returns `true` when a row exposes `getVisibleCells`. */
function hasVisibleCells(
  row: unknown,
): row is TableRow & { getVisibleCells: () => TableRowCell[] } {
  return isRecord(row) && isFunction(row.getVisibleCells);
}

/** Extracts visible cells from a row. */
export function extractVisibleCells(row: TableRow | null | undefined): TableRowCell[] {
  return hasVisibleCells(row) ? row.getVisibleCells() : [];
}

/** Extracts flattened dot paths from an object. */
export function extract(target: unknown, prefix = ''): string[] {
  if (!target || typeof target !== 'object') return [];
  if (Array.isArray(target))
    return target.length ? extract(target[0], prefix ? `${prefix}.0` : '0') : [];
  return Object.entries(target).flatMap(([key, value]) =>
    typeof value === 'object' && value
      ? extract(value, prefix ? `${prefix}.${key}` : key)
      : [prefix ? `${prefix}.${key}` : key],
  );
}

/** Validates a value against a schema type. */
export function validate(value: unknown, type: SchemaAttribute['type']): boolean {
  return !value
    ? true
    : type === 'phone'
      ? PHONE_PATTERN.test(formatValue(value))
      : type === 'url'
        ? LINK_PATTERN.test(formatValue(value))
        : true;
}
