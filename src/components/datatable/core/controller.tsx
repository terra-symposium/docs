/**
 * astro/src/pages/docs/custom/datatable/core/controller.tsx
 * State and derived table wiring for the interactive data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { createColumns, getColumnId } from '../features/columns.js';
import { hasChanges } from '../features/save.js';
// prettier-ignore
import { $filters, createCacheStore, createId, createInterfaceExport, createInterfaceStore, deepClone, extractInlineSorts, get, normalizeDraft, resolve, setDeep, stripInlineSort, toTrimmedString, useTablePipeline } from './utils.js';
import { useStore } from '@nanostores/react';
import { functionalUpdate, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// types
// prettier-ignore
import type { CacheRecord, ChangeDetectionContext, DataRecord, DataTableProps, DataTableUiState, DiscardActionContext, InterfaceConfig, InterfaceExportBundle, SaveActionContext, SchemaAttribute, TableCellsState, TableColumn, TableRow as DataTableRow, } from './types.js';
import type { PaginationState, SortingState, Table as ReactTable } from '@tanstack/react-table';
import type { Dispatch, SetStateAction } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

type CellHistoryEntry = {
  id: string;
  column: string;
  previous: unknown;
  next: unknown;
};

type DataTableBaseline = {
  interface: InterfaceConfig;
  cache: CacheRecord;
  ui: {
    filter: string;
    columns: DataTableUiState['columns'];
  };
  data: DataRecord[];
};

export type DataTableController = {
  cache: ReturnType<typeof createCacheStore>;
  changeContext: ChangeDetectionContext;
  columnCount: number;
  discardContext: DiscardActionContext;
  duplicateRecord?: (record: DataRecord) => void;
  fields: SchemaAttribute[];
  groups: [string, DataTableRow[]][] | null;
  options: NonNullable<DataTableProps['options']>;
  rows: DataTableRow[];
  saveContext: SaveActionContext;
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

/**
 * Builds the controller state consumed by the data table shell and render components.
 *
 * @param props - Table data, schema, persistence, and UI configuration.
 * @returns Stable controller data for toolbar, grid, and pager composition.
 */
export function useDataTableController(props: DataTableProps): DataTableController {
  /*//////////////////////////////////////////////////
	INPUTS
	//////////////////////////////////////////////////*/

  // keep optional props stable so derived table state only changes when real inputs change
  const { data, schema, loading, filter, onUpdate, onAdd, createDraft, onSave } = props;
  const config = props.config;
  const custom = useMemo<TableColumn[]>(() => props.columns ?? [], [props.columns]);
  const slots = useMemo<NonNullable<DataTableProps['slots']>>(
    () => props.slots ?? {},
    [props.slots],
  );
  const options = useMemo<NonNullable<DataTableProps['options']>>(
    () => props.options ?? {},
    [props.options],
  );

  /*//////////////////////////////////////////////////
	BASELINES
	//////////////////////////////////////////////////*/

  // keep one clean snapshot so external resets, discard, and save comparisons read the same baseline
  const baselineValue = useMemo<DataTableBaseline>(() => {
    const initialUi = config?.initialUi;
    return {
      interface: deepClone(config?.interface ?? { mergeKey: '', sources: [], fields: schema }),
      cache: deepClone((config?.cache ?? {}) as CacheRecord),
      ui: {
        filter: initialUi?.filter ?? '',
        columns: deepClone(initialUi?.columns ?? { order: [], sizing: {}, visibility: {} }),
      },
      data: deepClone(data),
    };
  }, [config?.cache, config?.initialUi, config?.interface, data, schema]);
  const [baseline, setBaseline] = useState<DataTableBaseline>(() => baselineValue);
  const [store] = useState<ReturnType<typeof createInterfaceStore>>(() =>
    createInterfaceStore(deepClone(baselineValue.interface)),
  );
  const [cache] = useState<ReturnType<typeof createCacheStore>>(() =>
    createCacheStore(deepClone(baselineValue.cache)),
  );
  const [draftData, setDraftData] = useState<DataRecord[]>(() => deepClone(baselineValue.data));
  const [hasLocalEdits, setHasLocalEdits] = useState(false);

  /*//////////////////////////////////////////////////
	STATE
	//////////////////////////////////////////////////*/

  // read the working interface and shared query so renderers stay in sync with external tooling
  const view: InterfaceConfig = useStore(store);
  const query = useStore($filters).query ?? '';
  const initialPrimarySort: SortingState = [
    { id: baselineValue.interface.mergeKey || '_id', desc: false },
  ];
  const primarySort = useMemo<SortingState>(
    () => [{ id: view.mergeKey || baselineValue.interface.mergeKey || '_id', desc: false }],
    [baselineValue.interface.mergeKey, view.mergeKey],
  );
  const [ui, setUi] = useState<DataTableUiState>({
    sort: initialPrimarySort,
    page: { pageIndex: 0, pageSize: 50 },
    collapsed: {},
    columns: deepClone(baselineValue.ui.columns),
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
  const setColumns = useCallback((next: SetStateAction<DataTableUiState['columns']>): void => {
    setUi((previous) => {
      const columns = functionalUpdate(next, previous.columns);
      return JSON.stringify(columns) === JSON.stringify(previous.columns)
        ? previous
        : { ...previous, columns };
    });
  }, []);
  const setCollapsed = useCallback((next: SetStateAction<DataTableUiState['collapsed']>): void => {
    setUi((previous) => {
      const collapsed = functionalUpdate(next, previous.collapsed);
      return JSON.stringify(collapsed) === JSON.stringify(previous.collapsed)
        ? previous
        : { ...previous, collapsed };
    });
  }, []);
  const setPage = useCallback((next: SetStateAction<DataTableUiState['page']>): void => {
    setUi((previous) => {
      const page = functionalUpdate(next, previous.page);
      return page.pageIndex === previous.page.pageIndex && page.pageSize === previous.page.pageSize
        ? previous
        : { ...previous, page };
    });
  }, []);

  // write through the draft immediately so cell edits stay synchronous before save
  const commitChange = useCallback(
    (id: string, column: string, value: unknown): void => {
      setHasLocalEdits(true);
      setDraftData((previous) =>
        previous.map((record) => (record._id === id ? setDeep(record, column, value) : record)),
      );
      onUpdate?.(id, column, value);
    },
    [onUpdate],
  );
  const handleUpdate = useCallback(
    (id: string, column: string, value: unknown): void => {
      const current = get(
        (hasLocalEdits ? draftData : data).find((record) => record._id === id),
        column,
      );
      if (JSON.stringify(current) === JSON.stringify(value)) return;
      setUndoStack((previous) => [...previous, { id, column, previous: current, next: value }]);
      setRedoStack([]);
      commitChange(id, column, value);
    },
    [commitChange, data, draftData, hasLocalEdits],
  );
  const undo = useCallback((): void => {
    setUndoStack((previous) => {
      const entry = previous.at(-1);
      if (!entry) return previous;
      const cell = { rowId: entry.id, columnId: entry.column };
      setRedoStack((next) => [...next, entry]);
      commitChange(entry.id, entry.column, entry.previous);
      setCells((current) => ({
        ...current,
        selected: cell,
        list: [cell],
        anchor: cell,
        editing: null,
      }));
      return previous.slice(0, -1);
    });
  }, [commitChange]);
  const redo = useCallback((): void => {
    setRedoStack((previous) => {
      const entry = previous.at(-1);
      if (!entry) return previous;
      const cell = { rowId: entry.id, columnId: entry.column };
      setUndoStack((next) => [...next, entry]);
      commitChange(entry.id, entry.column, entry.next);
      setCells((current) => ({
        ...current,
        selected: cell,
        list: [cell],
        anchor: cell,
        editing: null,
      }));
      return previous.slice(0, -1);
    });
  }, [commitChange]);
  const duplicateRecord = useCallback(
    (record: DataRecord): void => {
      if (!onAdd) return;
      const base = normalizeDraft({ _id: createId() }, createDraft?.());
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
      const resolved = next.reduce<SortingState>((list, item) => {
        const id = String(item.id);
        const index = list.findIndex(
          (entry) => String(entry.id).toLowerCase() === id.toLowerCase(),
        );
        const value = { id, desc: item.desc };
        if (index < 0) return [...list, value];
        list.splice(index, 1);
        return [...list, value];
      }, []);
      const base = stripInlineSort(query);
      setUi((previous) => ({ ...previous, sort: resolved.length ? resolved : primarySort }));
      const text = [
        base,
        resolved
          .map((item) => `sort:${String(item.id).toLowerCase()}:${item.desc ? 'desc' : 'asc'}`)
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
  const fields: SchemaAttribute[] = view.fields.length ? view.fields : schema;
  const columns: TableColumn[] = useMemo<TableColumn[]>(
    () =>
      createColumns({
        custom,
        data,
        fields,
        handleUpdate,
        loading,
        options,
        slots,
        view: view.view,
      }),
    [custom, data, fields, handleUpdate, loading, options, slots, view.view],
  );
  const results = useTablePipeline(activeData, ui.sort, fields, columns, filter);
  const payload: InterfaceExportBundle = useMemo<InterfaceExportBundle>(
    () =>
      createInterfaceExport({
        configuration: view,
        data: activeData,
        local: config?.local,
        original: config?.original ?? [],
        ui: {
          filter: query.trim(),
          columns: ui.columns,
        },
        ...(config?.persist ? { persist: config.persist } : {}),
        schema: fields,
      }),
    [view, activeData, config?.local, config?.original, config?.persist, fields, query, ui.columns],
  );
  const saveContext = useMemo<SaveActionContext>(
    () => ({
      payload,
      ...(onSave ? { onSave } : {}),
      ...(config?.onExport ? { onExport: config.onExport } : {}),
      ...(config?.exportName ? { exportName: config.exportName } : {}),
    }),
    [payload, onSave, config?.onExport, config?.exportName],
  );
  const changeContext = useMemo<ChangeDetectionContext>(
    () => ({
      payload,
      view,
      compareMutations: config?.mutations ?? [],
      compareInterface: baseline.interface,
      compareUi: baseline.ui,
    }),
    [payload, view, config?.mutations, baseline.interface, baseline.ui],
  );
  const discardContext = useMemo<DiscardActionContext>(
    () => ({
      store,
      cache,
      initialInterface: baseline.interface,
      initialCache: baseline.cache,
      initialUi: baseline.ui,
      baselineData: baseline.data,
      setDraftData,
      setFilter: (value) => $filters.setKey('query', value),
      setHasLocalEdits,
      setUi,
      logger: (snapshot) => console.log('[DataTable] Discard executed:', snapshot),
    }),
    [baseline, cache, store],
  );
  const syncingBaseline =
    !hasLocalEdits &&
    (baseline !== baselineValue ||
      (baselineValue.interface.fields.length > 0 && !view.fields.length) ||
      (baselineValue.ui.columns.order.length > 0 && !ui.columns.order.length) ||
      (baselineValue.data.length > 0 && !draftData.length));

  // keep dirty state derived from exportable changes so transient UI noise does not mark the table as edited
  const modified = useMemo(
    (): boolean => (!loading && !syncingBaseline ? hasChanges({ changeContext }) : false),
    [changeContext, loading, syncingBaseline],
  );

  // let TanStack own only the visible page while the controller owns filtering, sorting, and persisted UI state
  const table = useReactTable<DataRecord>({
    data: results.slice(
      ui.page.pageIndex * ui.page.pageSize,
      (ui.page.pageIndex + 1) * ui.page.pageSize,
    ),
    columns,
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
      setColumns((previous) => ({
        ...previous,
        order: functionalUpdate(updater, previous.order),
      })),
    onColumnVisibilityChange: (updater) =>
      setColumns((previous) => ({
        ...previous,
        visibility: functionalUpdate(updater, previous.visibility),
      })),
    onColumnSizingChange: (updater) =>
      setColumns((previous) => ({
        ...previous,
        sizing: functionalUpdate(updater, previous.sizing),
      })),
    onPaginationChange: (updater) => setPage((previous) => functionalUpdate(updater, previous)),
    onSortingChange: (updater) => updateSort(functionalUpdate(updater, ui.sort)),
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    meta: {
      update: handleUpdate,
      options,
      cells,
      setCells,
      undo,
      redo,
    },
  });
  const rows = table.getRowModel().rows;
  const groups: [string, DataTableRow[]][] | null = useMemo(() => {
    const field = fields.find((attribute) => attribute.name === 'Group');
    return !field
      ? null
      : Array.from(
          rows
            .reduce(
              (
                map: Map<string, DataTableRow[]>,
                row: DataTableRow,
              ): Map<string, DataTableRow[]> => {
                // resolve through the schema so grouped labels match the formatted cell text
                const raw = get(row.original, 'Group');
                const label = resolve(raw, field) || toTrimmedString(raw) || 'Uncategorised';
                return map.set(label, [...(map.get(label) ?? []), row]);
              },
              new Map<string, DataTableRow[]>(),
            )
            .entries(),
        ).sort(([first], [second]) =>
          String(first).localeCompare(String(second), undefined, {
            sensitivity: 'base',
            numeric: true,
          }),
        );
  }, [fields, rows]);
  const columnCount = columns.length || 1;

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // only rehydrate from external props while the user is clean so local edits never get silently replaced
  useEffect(() => {
    if (hasLocalEdits || baseline === baselineValue) return;
    const uiChanged = JSON.stringify(baseline.ui) !== JSON.stringify(baselineValue.ui);
    setBaseline(baselineValue);
    setDraftData(deepClone(baselineValue.data));
    store.set(deepClone(baselineValue.interface));
    cache.set(deepClone(baselineValue.cache));
    if (uiChanged) {
      setUi((previous) => ({ ...previous, columns: deepClone(baselineValue.ui.columns) }));
    }
    setUndoStack([]);
    setRedoStack([]);
  }, [baseline, baselineValue, cache, hasLocalEdits, store]);

  // keep the shared filter store aligned with the persisted UI filter when a table instance hydrates
  useEffect(() => {
    if (hasLocalEdits) return;
    $filters.setKey('query', baselineValue.ui.filter);
  }, [baselineValue.ui.filter, hasLocalEdits]);

  // fall back to the raw schema when no external interface controller is mounted
  useEffect(() => {
    if (!config?.interface) store.setKey('fields', schema);
  }, [schema, store, config?.interface]);

  // clear dependent selection state when there is no focused cell left to anchor it
  useEffect(() => {
    if (cells.selected) return;
    setCells((current) => ({ ...current, editing: null, list: [], anchor: null }));
  }, [cells.selected]);

  // copied cell references cannot survive row deletion because paste targets would point at missing data
  useEffect(() => {
    const source = hasLocalEdits ? draftData : data;
    if (!cells.copied || source.some((record) => record._id === cells.copied?.rowId)) return;
    setCells((current) => ({ ...current, copied: null }));
  }, [cells.copied, data, draftData, hasLocalEdits]);

  // derive visible sort from inline filter tokens first so query text remains the source of truth for sorting
  useEffect(() => {
    const activeFilter = [query, filter].filter(Boolean).join(' ').trim();
    const next = extractInlineSorts(activeFilter).reduce<SortingState>((list, inline) => {
      const id =
        fields.find((field) => field.name.toLowerCase() === inline.id.toLowerCase())?.name ||
        inline.id;
      const index = list.findIndex((item) => String(item.id).toLowerCase() === id.toLowerCase());
      const value = { id, desc: inline.desc };
      if (index < 0) return [...list, value];
      list.splice(index, 1);
      return [...list, value];
    }, []);
    const resolved = next.length ? next : primarySort;
    if (
      resolved.length !== ui.sort.length ||
      resolved.some(
        (item, index) => item.id !== ui.sort[index]?.id || item.desc !== ui.sort[index]?.desc,
      )
    )
      setUi((previous) => ({ ...previous, sort: resolved }));
  }, [fields, filter, primarySort, query, ui.sort]);

  // prune stale column UI state whenever regenerated columns add, remove, or rename identifiers
  useEffect(() => {
    const ids = columns
      .map(getColumnId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (!ids.length) return;
    setColumns((previous) => ({
      order: [
        ...previous.order.filter((id) => ids.includes(id)),
        ...ids.filter((id) => !previous.order.includes(id)),
      ],
      sizing: Object.fromEntries(
        Object.entries(previous.sizing).filter(([id]) => ids.includes(id)),
      ),
      visibility: Object.fromEntries(
        Object.entries(previous.visibility).filter(([id]) => ids.includes(id)),
      ),
    }));
  }, [columns, setColumns]);

  // preserve group collapse intent across regrouping instead of reopening every section after each filter change
  useEffect(() => {
    setCollapsed(
      !groups
        ? {}
        : (previous) =>
            Object.fromEntries(
              groups.map(([label]): [string, boolean] => [label, previous[label] ?? false]),
            ),
    );
  }, [groups, setCollapsed]);

  // derive draft mode from exportable mutations so save/discard visibility stays consistent with the payload
  useEffect(() => {
    if (hasLocalEdits === modified) return;
    setHasLocalEdits(modified);
  }, [hasLocalEdits, modified]);

  // autosave blob-backed tables after edits settle so manual save/discard can disappear
  useEffect(() => {
    if (!config?.autosave || !modified) return;
    const signature = JSON.stringify(payload);
    if (autosaved.current === signature) return;
    const timer = window.setTimeout(() => {
      if (onSave) {
        if (onSave.length > 0) (onSave as (bundle: InterfaceExportBundle) => void)(payload);
        else (onSave as () => void)();
      } else if (config.onExport) config.onExport(payload);
      autosaved.current = signature;
    }, 500);
    return () => window.clearTimeout(timer);
  }, [config, modified, onSave, payload]);

  useEffect(() => {
    if (modified) return;
    autosaved.current = '';
  }, [modified]);

  /*//////////////////////////////////////////////////
	RETURN
	//////////////////////////////////////////////////*/

  return {
    cache,
    changeContext,
    columnCount,
    discardContext,
    ...(onAdd ? { duplicateRecord } : {}),
    fields,
    groups,
    options,
    rows,
    saveContext,
    setCollapsed,
    setColumns,
    setPage,
    store,
    table,
    ui,
    updateSort,
  };
}
