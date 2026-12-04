/**
 * src/components/datatable/core/controller.tsx
 * State and derived table wiring for the interactive data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createCols, getColId } from '../features/columns.js';
import { hasChanges } from '../features/save.js';
// prettier-ignore
import { $filters, createCacheStore, createId, createInterfaceExport, createInterfaceStore, deepClone, extractInlineSorts, get, normDraft, res, setDeep, stripInlineSort, toTrimmedString, useTablePipeline } from './utils.js';
import { useStore } from '@nanostores/react';
import { functionalUpdate, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// TYPES
// prettier-ignore
import type { CacheRecord, ChangeDetectionCtx, DataRecord, DataTableProps, DataTableUiState, DiscardActionCtx, InterfaceCfg, InterfaceExportBundle, SaveActionCtx, SchemaAttr, TableCellsState, TableCol, TableRow as DataTableRow, } from './types.js';
import type { PaginationState, SortingState, Table as ReactTable } from '@tanstack/react-table';
import type { Dispatch, SetStateAction } from 'react';

/*//////////////////////////////////////////////////
CONTROLLER TYPES
//////////////////////////////////////////////////*/

/**
 * One cell edit retained for undo and redo.
 */
type CellHistoryEntry = {
  id: string;
  column: string;
  previous: unknown;
  next: unknown;
};

/**
 * Initial interface, cache, UI, and data snapshot used to detect resets.
 */
type DataTableBaseline = {
  interface: InterfaceCfg;
  cache: CacheRecord;
  ui: {
    filter: string;
    columns: DataTableUiState['columns'];
  };
  data: DataRecord[];
};

// hygiene-ignore single-use -- This exported type defines the shared contract between controller and table render modules.
/**
 * State and handlers shared by the DataTable toolbar, grid, and pager.
 */
export type DataTableController = {
  cache: ReturnType<typeof createCacheStore>;
  changeContext: ChangeDetectionCtx;
  columnCount: number;
  discardContext: DiscardActionCtx;
  duplicateRecord?: (record: DataRecord) => void;
  fields: SchemaAttr[];
  groups: [string, DataTableRow[]][] | null;
  options: NonNullable<DataTableProps['options']>;
  rows: DataTableRow[];
  saveContext: SaveActionCtx;
  setCollapsed: Dispatch<SetStateAction<DataTableUiState['collapsed']>>;
  setColumns: Dispatch<SetStateAction<DataTableUiState['columns']>>;
  setPage: Dispatch<SetStateAction<DataTableUiState['page']>>;
  store: ReturnType<typeof createInterfaceStore>;
  table: ReactTable<DataRecord>;
  ui: DataTableUiState;
  updateSort: (next: SortingState) => void;
};

/*//////////////////////////////////////////////////
HOOKS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- This exported hook is the controller API consumed by the table shell.
/**
 * Builds the controller state consumed by the data table shell and render components.
 *
 * @param props - Input records, field schema, callbacks, and optional table configuration.
 *
 * @returns The current table model and actions consumed by the DataTable render components.
 */
export function useDataTableController(props: DataTableProps): DataTableController {
  /*//////////////////////////////////////////////////
	INPUTS
	//////////////////////////////////////////////////*/

  // keep optional props stable so derived table state only changes when real inputs change
  const { data, schema, loading, filter, onUpdate, onAdd, createDraft, onSave } = props;
  const cfg = props.config;
  const custom = useMemo<TableCol[]>(() => props.columns ?? [], [props.columns]);
  const slots = useMemo<NonNullable<DataTableProps['slots']>>(
    () => props.slots ?? {},
    [props.slots],
  );
  const opts = useMemo<NonNullable<DataTableProps['options']>>(
    () => props.options ?? {},
    [props.options],
  );

  /*//////////////////////////////////////////////////
	BASELINES
	//////////////////////////////////////////////////*/

  // keep one clean snapshot so external resets, discard, and save comparisons read the same baseline
  const baselineVal = useMemo<DataTableBaseline>(() => {
    const initialUi = cfg?.initialUi;
    return {
      interface: deepClone(cfg?.interface ?? { mergeKey: '', sources: [], fields: schema }),
      cache: deepClone((cfg?.cache ?? {}) as CacheRecord),
      ui: {
        filter: initialUi?.filter ?? '',
        columns: deepClone(initialUi?.columns ?? { order: [], sizing: {}, visibility: {} }),
      },
      data: deepClone(data),
    };
  }, [cfg?.cache, cfg?.initialUi, cfg?.interface, data, schema]);
  const [baseline, setBaseline] = useState<DataTableBaseline>(() => baselineVal);
  const [store] = useState<ReturnType<typeof createInterfaceStore>>(() =>
    createInterfaceStore(deepClone(baselineVal.interface)),
  );
  const [cache] = useState<ReturnType<typeof createCacheStore>>(() =>
    createCacheStore(deepClone(baselineVal.cache)),
  );
  const [draftData, setDraftData] = useState<DataRecord[]>(() => deepClone(baselineVal.data));
  const [hasLocalEdits, setHasLocalEdits] = useState(false);

  /*//////////////////////////////////////////////////
	STATE
	//////////////////////////////////////////////////*/

  // read the working interface and shared query so renderers stay in sync with external tooling
  const view: InterfaceCfg = useStore(store);
  const query = useStore($filters).query ?? '';
  const primarySort = useMemo<SortingState>(
    () => [{ id: view.mergeKey || baselineVal.interface.mergeKey || '_id', desc: false }],
    [baselineVal.interface.mergeKey, view.mergeKey],
  );
  const [ui, setUi] = useState<DataTableUiState>({
    sort: [{ id: baselineVal.interface.mergeKey || '_id', desc: false }],
    page: { pageIndex: 0, pageSize: 50 },
    collapsed: {},
    columns: deepClone(baselineVal.ui.columns),
  });
  const [cells, setCells] = useState<TableCellsState>({
    selected: null,
    list: [],
    anchor: null,
    editing: null,
    copied: null,
  });
  const [, setUndoStack] = useState<CellHistoryEntry[]>([]);
  const [, setRedoStack] = useState<CellHistoryEntry[]>([]);
  const autosaved = useRef<string>('');

  /*//////////////////////////////////////////////////
	ACTIONS
	//////////////////////////////////////////////////*/

  // update UI slices through focused setters so child components cannot rewrite unrelated state
  const setCols = useCallback((next: SetStateAction<DataTableUiState['columns']>): void => {
    setUi((prev) => {
      const cols = functionalUpdate(next, prev.columns);
      return JSON.stringify(cols) === JSON.stringify(prev.columns)
        ? prev
        : { ...prev, columns: cols };
    });
  }, []);
  const setCollapsed = useCallback((next: SetStateAction<DataTableUiState['collapsed']>): void => {
    setUi((prev) => {
      const collapsed = functionalUpdate(next, prev.collapsed);
      return JSON.stringify(collapsed) === JSON.stringify(prev.collapsed)
        ? prev
        : { ...prev, collapsed };
    });
  }, []);
  const setPage = useCallback((next: SetStateAction<DataTableUiState['page']>): void => {
    setUi((prev) => {
      const page = functionalUpdate(next, prev.page);
      return page.pageIndex === prev.page.pageIndex && page.pageSize === prev.page.pageSize
        ? prev
        : { ...prev, page };
    });
  }, []);

  // write through the draft immediately so cell edits stay synchronous before save
  const commitChange = useCallback(
    (id: string, col: string, val: unknown): void => {
      setHasLocalEdits(true);
      setDraftData((prev) => prev.map((r) => (r._id === id ? setDeep(r, col, val) : r)));
      onUpdate?.(id, col, val);
    },
    [onUpdate],
  );
  const handleUpdate = useCallback(
    (id: string, col: string, val: unknown): void => {
      const curr = get(
        (hasLocalEdits ? draftData : data).find((r) => r._id === id),
        col,
      );
      if (JSON.stringify(curr) === JSON.stringify(val)) return;
      setUndoStack((prev) => [...prev, { id, column: col, previous: curr, next: val }]);
      setRedoStack([]);
      commitChange(id, col, val);
    },
    [commitChange, data, draftData, hasLocalEdits],
  );
  // hygiene-ignore single-use -- Keep undo stable for memoized table controls and event handlers.
  const undo = useCallback((): void => {
    setUndoStack((prev) => {
      const entry = prev.at(-1);
      if (!entry) return prev;
      const cell = { rowId: entry.id, columnId: entry.column };
      setRedoStack((next) => [...next, entry]);
      commitChange(entry.id, entry.column, entry.previous);
      setCells((curr) => ({
        ...curr,
        selected: cell,
        list: [cell],
        anchor: cell,
        editing: null,
      }));
      return prev.slice(0, -1);
    });
  }, [commitChange]);
  // hygiene-ignore single-use -- Keep redo stable for memoized table controls and event handlers.
  const redo = useCallback((): void => {
    setRedoStack((prev) => {
      const entry = prev.at(-1);
      if (!entry) return prev;
      const cell = { rowId: entry.id, columnId: entry.column };
      setUndoStack((next) => [...next, entry]);
      commitChange(entry.id, entry.column, entry.next);
      setCells((curr) => ({
        ...curr,
        selected: cell,
        list: [cell],
        anchor: cell,
        editing: null,
      }));
      return prev.slice(0, -1);
    });
  }, [commitChange]);
  // hygiene-ignore single-use -- Keep the duplicate action stable for the toolbar consumer.
  const duplicateRecord = useCallback(
    (record: DataRecord): void => {
      if (!onAdd) return;
      const base = normDraft({ _id: createId() }, createDraft?.());
      const clone = {
        ...base,
        ...deepClone(record),
        _id: base._id,
      } as DataRecord;
      if ('id' in clone) delete clone.id;
      onAdd(clone);
    },
    [createDraft, onAdd],
  );
  const updateSort = useCallback(
    (next: SortingState): void => {
      const resolved = next.reduce<SortingState>((l, i) => {
        const id = String(i.id);
        const index = l.findIndex((e) => String(e.id).toLowerCase() === id.toLowerCase());
        const val = { id, desc: i.desc };
        if (index < 0) return [...l, val];
        l.splice(index, 1);
        return [...l, val];
      }, []);
      setUi((prev) => ({ ...prev, sort: resolved.length ? resolved : primarySort }));
      const text = [
        stripInlineSort(query),
        resolved
          .map((i) => `sort:${String(i.id).toLowerCase()}:${i.desc ? 'desc' : 'asc'}`)
          .join(' '),
      ]
        .filter(Boolean)
        .join(' ');
      if (text !== query) $filters.setKey('query', text);
    },
    [primarySort, query],
  );

  /*//////////////////////////////////////////////////
	DERIVED DATA
	//////////////////////////////////////////////////*/

  // prefer the editable draft once the table diverges so all projections share one working copy
  const activeData = hasLocalEdits ? draftData : data;
  const fields: SchemaAttr[] = view.fields.length ? view.fields : schema;
  const cols: TableCol[] = useMemo<TableCol[]>(
    () =>
      createCols({
        custom,
        data,
        fields,
        handleUpdate,
        loading,
        options: opts,
        slots,
        view: view.view,
      }),
    [custom, data, fields, handleUpdate, loading, opts, slots, view.view],
  );
  const results = useTablePipeline(activeData, ui.sort, fields, cols, filter);
  const payload: InterfaceExportBundle = useMemo<InterfaceExportBundle>(
    () =>
      createInterfaceExport({
        configuration: view,
        data: activeData,
        local: cfg?.local,
        original: cfg?.original ?? [],
        ui: {
          filter: query.trim(),
          columns: ui.columns,
        },
        ...(cfg?.persist ? { persist: cfg.persist } : {}),
        schema: fields,
      }),
    [view, activeData, cfg?.local, cfg?.original, cfg?.persist, fields, query, ui.columns],
  );
  // hygiene-ignore single-use -- Preserve a stable context object so save controls only update when save inputs change.
  const saveCtx = useMemo<SaveActionCtx>(
    () => ({
      payload,
      ...(onSave ? { onSave } : {}),
      ...(cfg?.onExport ? { onExport: cfg.onExport } : {}),
      ...(cfg?.exportName ? { exportName: cfg.exportName } : {}),
    }),
    [payload, onSave, cfg?.onExport, cfg?.exportName],
  );
  const changeCtx = useMemo<ChangeDetectionCtx>(
    () => ({
      payload,
      view,
      compareMutations: cfg?.mutations ?? [],
      compareInterface: baseline.interface,
      compareUi: baseline.ui,
    }),
    [payload, view, cfg?.mutations, baseline.interface, baseline.ui],
  );
  // hygiene-ignore single-use -- Preserve a stable context object so discard controls only update when discard inputs change.
  const discardCtx = useMemo<DiscardActionCtx>(
    () => ({
      store,
      cache,
      initialInterface: baseline.interface,
      initialCache: baseline.cache,
      initialUi: baseline.ui,
      baselineData: baseline.data,
      setDraftData,
      setFilter: (val) => $filters.setKey('query', val),
      setHasLocalEdits,
      setUi,
      logger: (snapshot) => console.log('[DataTable] Discard executed:', snapshot),
    }),
    [baseline, cache, store],
  );
  const syncingBaseline =
    !hasLocalEdits &&
    (baseline !== baselineVal ||
      (baselineVal.interface.fields.length > 0 && !view.fields.length) ||
      (baselineVal.ui.columns.order.length > 0 && !ui.columns.order.length) ||
      (baselineVal.data.length > 0 && !draftData.length));

  // keep dirty state derived from exportable changes so transient UI noise does not mark the table as edited
  const modified = useMemo(
    (): boolean =>
      !loading && !syncingBaseline ? hasChanges({ changeContext: changeCtx }) : false,
    [changeCtx, loading, syncingBaseline],
  );

  // let TanStack own only the visible page while the controller owns filtering, sorting, and persisted UI state
  const table = useReactTable<DataRecord>({
    data: results.slice(
      ui.page.pageIndex * ui.page.pageSize,
      (ui.page.pageIndex + 1) * ui.page.pageSize,
    ),
    columns: cols,
    defaultColumn: {
      minSize: 32,
      size: 180,
    },
    pageCount: Math.ceil(results.length / ui.page.pageSize),
    state: {
      sorting: ui.sort,
      pagination: ui.page as PaginationState,
      columnOrder: ui.columns.order,
      columnSizing: ui.columns.sizing,
      columnVisibility: ui.columns.visibility,
    },
    onColumnOrderChange: (updater) =>
      setCols((prev) => ({ ...prev, order: functionalUpdate(updater, prev.order) })),
    onColumnVisibilityChange: (updater) =>
      setCols((prev) => ({ ...prev, visibility: functionalUpdate(updater, prev.visibility) })),
    onColumnSizingChange: (updater) =>
      setCols((prev) => ({ ...prev, sizing: functionalUpdate(updater, prev.sizing) })),
    onPaginationChange: (updater) => setPage((prev) => functionalUpdate(updater, prev)),
    onSortingChange: (updater) => updateSort(functionalUpdate(updater, ui.sort)),
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    meta: { update: handleUpdate, options: opts, cells, setCells, undo, redo },
  });
  const rows = table.getRowModel().rows;
  const groups: [string, DataTableRow[]][] | null = useMemo(() => {
    const field = fields.find((a) => a.name === 'Group');
    return !field
      ? null
      : Array.from(
          rows
            .reduce(
              (m: Map<string, DataTableRow[]>, r: DataTableRow): Map<string, DataTableRow[]> => {
                // resolve through the schema so grouped labels match the formatted cell text
                const raw = get(r.original, 'Group');
                const label = res(raw, field) || toTrimmedString(raw) || 'Uncategorised';
                return m.set(label, [...(m.get(label) ?? []), r]);
              },
              new Map<string, DataTableRow[]>(),
            )
            .entries(),
        ).sort(([f], [s]) =>
          String(f).localeCompare(String(s), undefined, { sensitivity: 'base', numeric: true }),
        );
  }, [fields, rows]);
  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // only rehydrate from external props while the user is clean so local edits never get silently replaced
  useEffect(() => {
    if (hasLocalEdits || baseline === baselineVal) return;
    // hygiene-ignore single-use -- Capture the previous comparison before resetting baseline state in this effect.
    const uiChanged = JSON.stringify(baseline.ui) !== JSON.stringify(baselineVal.ui);
    setBaseline(baselineVal);
    setDraftData(deepClone(baselineVal.data));
    store.set(deepClone(baselineVal.interface));
    cache.set(deepClone(baselineVal.cache));
    if (uiChanged) setUi((prev) => ({ ...prev, columns: deepClone(baselineVal.ui.columns) }));
    setUndoStack([]);
    setRedoStack([]);
  }, [baseline, baselineVal, cache, hasLocalEdits, store]);

  // keep the shared filter store aligned with the persisted UI filter when a table instance hydrates
  useEffect(() => {
    if (hasLocalEdits) return;
    $filters.setKey('query', baselineVal.ui.filter);
  }, [baselineVal.ui.filter, hasLocalEdits]);

  // fall back to the raw schema when no external interface controller is mounted
  useEffect(() => {
    if (!cfg?.interface) store.setKey('fields', schema);
  }, [schema, store, cfg?.interface]);

  // clear dependent selection state when there is no focused cell left to anchor it
  useEffect(() => {
    if (cells.selected) return;
    setCells((curr) => ({ ...curr, editing: null, list: [], anchor: null }));
  }, [cells.selected]);

  // copied cell references cannot survive row deletion because paste targets would point at missing data
  useEffect(() => {
    if (
      !cells.copied ||
      (hasLocalEdits ? draftData : data).some((r) => r._id === cells.copied?.rowId)
    )
      return;
    setCells((curr) => ({ ...curr, copied: null }));
  }, [cells.copied, data, draftData, hasLocalEdits]);

  // derive visible sort from inline filter tokens first so query text remains the source of truth for sorting
  useEffect(() => {
    const next = extractInlineSorts(
      [query, filter].filter(Boolean).join(' ').trim(),
    ).reduce<SortingState>((l, n) => {
      const id = fields.find((f) => f.name.toLowerCase() === n.id.toLowerCase())?.name || n.id;
      const index = l.findIndex((i) => String(i.id).toLowerCase() === id.toLowerCase());
      const val = { id, desc: n.desc };
      if (index < 0) return [...l, val];
      l.splice(index, 1);
      return [...l, val];
    }, []);
    const res = next.length ? next : primarySort;
    if (
      res.length !== ui.sort.length ||
      res.some((t, i) => t.id !== ui.sort[i]?.id || t.desc !== ui.sort[i]?.desc)
    )
      setUi((prev) => ({ ...prev, sort: res }));
  }, [fields, filter, primarySort, query, ui.sort]);

  // prune stale column UI state whenever regenerated columns add, remove, or rename identifiers
  useEffect(() => {
    const ids = cols
      .map(getColId)
      .filter((i): i is string => typeof i === 'string' && i.length > 0);
    if (!ids.length) return;
    setCols((prev) => ({
      order: [
        ...prev.order.filter((i) => ids.includes(i)),
        ...ids.filter((i) => !prev.order.includes(i)),
      ],
      sizing: Object.fromEntries(Object.entries(prev.sizing).filter(([i]) => ids.includes(i))),
      visibility: Object.fromEntries(
        Object.entries(prev.visibility).filter(([i]) => ids.includes(i)),
      ),
    }));
  }, [cols, setCols]);

  // preserve group collapse intent across regrouping instead of reopening every section after each filter change
  useEffect(() => {
    setCollapsed(
      !groups
        ? {}
        : (prev) =>
            Object.fromEntries(groups.map(([l]): [string, boolean] => [l, prev[l] ?? false])),
    );
  }, [groups, setCollapsed]);

  // derive draft mode from exportable mutations so save/discard visibility stays consistent with the payload
  useEffect(() => {
    if (hasLocalEdits === modified) return;
    setHasLocalEdits(modified);
  }, [hasLocalEdits, modified]);

  // autosave blob-backed tables after edits settle so manual save/discard can disappear
  useEffect(() => {
    if (!cfg?.autosave || !modified) return;
    const signature = JSON.stringify(payload);
    if (autosaved.current === signature) return;
    // hygiene-ignore single-use -- Retain the timer handle so this effect cleanup cancels the exact pending autosave.
    const timer = window.setTimeout(() => {
      if (onSave) {
        if (onSave.length > 0) (onSave as (bundle: InterfaceExportBundle) => void)(payload);
        else (onSave as () => void)();
      } else if (cfg.onExport) cfg.onExport(payload);
      autosaved.current = signature;
    }, 500);
    return () => window.clearTimeout(timer);
  }, [cfg, modified, onSave, payload]);

  useEffect(() => {
    if (modified) return;
    autosaved.current = '';
  }, [modified]);

  /*//////////////////////////////////////////////////
	RETURN
	//////////////////////////////////////////////////*/

  return {
    cache,
    changeContext: changeCtx,
    columnCount: cols.length || 1,
    discardContext: discardCtx,
    ...(onAdd ? { duplicateRecord } : {}),
    fields,
    groups,
    options: opts,
    rows,
    saveContext: saveCtx,
    setCollapsed,
    setColumns: setCols,
    setPage,
    store,
    table,
    ui,
    updateSort,
  };
}
