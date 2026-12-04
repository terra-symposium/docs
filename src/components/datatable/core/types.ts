/**
 * src/components/datatable/core/types.ts
 *
 * Centralising these interfaces keeps runtime modules focused on behaviour while
 * preventing duplicate structural definitions across the package.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// TYPES
import type {
  Cell as TableInstanceCell,
  ColumnSizingState,
  ColumnDef,
  PaginationState,
  Row,
  SortingState,
  Table as TableInstance,
} from '@tanstack/react-table';
import type { Dispatch, HTMLAttributes, ReactNode, SetStateAction } from 'react';
import type { MapStore } from 'nanostores';

/*//////////////////////////////////////////////////
BASIC TYPES
//////////////////////////////////////////////////*/

/**
 * How records from a source are combined with records already in the table.
 */
export type MergeMode = 'upsert' | 'patch' | 'append';

/**
 * Data shape used to validate and render one schema field.
 */
export type AttrType =
  'text' | 'number' | 'boolean' | 'date' | 'select' | 'image' | 'phone' | 'url';

/**
 * A label and stored value offered by a select or tag field.
 */
export type TagsOpt = { label: string; value: string };

/**
 * Optional filter text shared by the table's filter store.
 */
export interface FilterState {
  query?: string;
}

/*//////////////////////////////////////////////////
SCHEMA
//////////////////////////////////////////////////*/

/**
 * Field configuration used for rendering, editing, source mapping, and persistence.
 */
export interface SchemaAttr {
  name: string;
  type: AttrType;
  preview?: boolean;
  hidden?: boolean;
  removable?: boolean;
  transforms?: Record<string, string>;
  sources?: Record<
    string,
    { mode: MergeMode; mergeKey?: boolean; default?: string; override?: string }
  >;
  options?: string[];
  aliases?: Record<string, string>;
  multiple?: boolean;
  dynamic?: { index: string; label: string; value: string };
}

/**
 * A named set of fields displayed together in the configured table view.
 */
export interface ViewGroup {
  id: string;
  label: string;
  fields: string[];
}

/**
 * Ordered table view groups supplied by interface configuration.
 */
export interface ViewCfg {
  groups: ViewGroup[];
}

/**
 * Source identity, merge policy, and per-field mapping used by the interface editor.
 */
export interface DataSrc {
  id: string;
  name: string;
  source: 'remote' | 'local';
  type: 'primary' | 'secondary' | 'reference';
  mergeMode: MergeMode;
  recordCount: number;
  status: 'active' | 'inactive' | 'error';
  mapping: Record<string, string>;
  defaults: Record<string, string>;
  overrides: Record<string, string>;
  mergeKey?: string;
  virtual?: string[];
}

/*//////////////////////////////////////////////////
INTERFACE CONFIGURATION
//////////////////////////////////////////////////*/

/**
 * Editable table interface definition shared between the runtime and editor.
 */
export interface InterfaceCfg {
  sources: DataSrc[];
  fields: SchemaAttr[];
  mergeKey: string;
  view?: ViewCfg | undefined;
}

/**
 * Shared state input for an interface editor panel.
 */
export interface SubEditorProps {
  store: MapStore<InterfaceCfg>;
}

/*//////////////////////////////////////////////////
DATA
//////////////////////////////////////////////////*/

/**
 * A table row with a stable identifier and arbitrary schema-defined fields.
 */
export interface DataRecord {
  _id: string;
  [key: string]: unknown;
}

/**
 * A field identifier and its user-facing label in source configuration.
 */
export interface FieldOpt {
  name: string;
  label: string;
}

/**
 * Schema field names partitioned into source-native and mapped inputs.
 */
export interface SrcGroups {
  native: string[];
  inputs: string[];
}

/**
 * Current source-editor selection, field groups, preview, and loading state.
 */
export interface SrcEditorState {
  active: string | null;
  fields: SchemaAttr[];
  groups: SrcGroups;
  loading: boolean;
  preview: unknown[];
  source?: DataSrc | undefined;
  sources: DataSrc[];
}

/**
 * Mutations available to source-editor panels.
 */
export interface SrcEditorActions {
  removeVirtualField: (key: string) => void;
  renameVirtualField: (oldKey: string, newKey: string) => void;
  setActive: (id: string) => void;
  updateSource: (patch: Partial<DataSrc>) => void;
  updateSourceConfig: (section: 'overrides' | 'defaults', key: string, val: string) => void;
  updateSourceMapping: (key: string, val?: string) => void;
}

/**
 * State and callbacks passed from the source editor to its child panels.
 */
export interface SrcEditorProps {
  actions: SrcEditorActions;
  state: SrcEditorState;
}

/**
 * TanStack column definition specialized for DataTable records.
 */
export type TableCol = ColumnDef<DataRecord, unknown>;
/**
 * TanStack row model specialized for DataTable records.
 */
export type TableRow = Row<DataRecord>;
/**
 * TanStack cell model specialized for DataTable records.
 */
export type TableRowCell = TableInstanceCell<DataRecord, unknown>;

/**
 * Identifies a row and column pair in cell selection state.
 */
export interface TableCellState {
  rowId: string;
  columnId: string;
}

/**
 * Selection, editing, and clipboard state for the table grid.
 */
export interface TableCellsState {
  selected: TableCellState | null;
  list: TableCellState[];
  anchor: TableCellState | null;
  editing: TableCellState | null;
  copied: TableCellState | null;
}

/**
 * Callbacks and state exposed to cell renderers through TanStack table metadata.
 */
export interface TableMeta {
  update?: (id: string, col: string, val: unknown) => void;
  options: Record<string, TagsOpt[]>;
  cells: TableCellsState;
  setCells?: Dispatch<SetStateAction<TableCellsState>>;
  undo?: () => void;
  redo?: () => void;
}

/**
 * Schema field annotated with its position in the editor's current field list.
 */
export type EditorField = SchemaAttr & { index: number };

/*//////////////////////////////////////////////////
CACHE
//////////////////////////////////////////////////*/

/**
 * Cached record mutations associated with a source.
 */
export interface PatchBundle {
  updates: unknown[];
}

/**
 * Cache representation: complete rows or a patch bundle.
 */
export type CacheBucket = unknown[] | PatchBundle;

/**
 * Cache buckets keyed by source identifier.
 */
export type CacheRecord = Record<string, CacheBucket>;

/*//////////////////////////////////////////////////
EXPORT BUNDLES
//////////////////////////////////////////////////*/

/**
 * Complete schema, updates, local rows, UI state, and interface export payload.
 */
export interface InterfaceExportBundle {
  schema: SchemaAttr[];
  updates: DataRecord[];
  local?: DataRecord[] | undefined;
  ui: DataTablePersistedUi;
  interface: InterfaceCfg;
}

/**
 * Inputs used to derive a downloadable or callback-ready interface bundle.
 */
export interface InterfaceExportOpts {
  configuration: InterfaceCfg;
  data: DataRecord[];
  original: DataRecord[];
  local?: DataRecord[] | undefined;
  ui: DataTablePersistedUi;
  schema?: SchemaAttr[];
  persist?: ((record: DataRecord, attr: SchemaAttr) => boolean) | undefined;
}

/**
 * Inputs required to calculate persisted changes against an original dataset.
 */
export interface RecordDiffOpts {
  data: DataRecord[];
  original: DataRecord[];
  schema: SchemaAttr[];
  mergeKey: string;
  persist?: ((record: DataRecord, attr: SchemaAttr) => boolean) | undefined;
}

/*//////////////////////////////////////////////////
DATATABLE COMPONENT CONTRACTS
//////////////////////////////////////////////////*/

/**
 * Custom renderers keyed by field name and supplied with the current row.
 */
export type DataTableSlots = Record<string, (row: DataRecord) => ReactNode>;

/**
 * Runtime options for persistence, source loading, and export behavior.
 */
export interface DataTableCfgOpts {
  autosave?: boolean | undefined;
  interface?: InterfaceCfg;
  cache?: Record<string, unknown>;
  onLoad?: ((id: string) => void) | undefined;
  original?: DataRecord[];
  local?: DataRecord[] | undefined;
  mutations?: DataRecord[];
  initialUi?: DataTablePersistedUi;
  exportName?: string;
  onExport?: (bundle: InterfaceExportBundle) => void;
  persist?: ((record: DataRecord, attr: SchemaAttr) => boolean) | undefined;
}

/**
 * Public input contract for the DataTable component.
 */
export interface DataTableProps {
  data: DataRecord[];
  schema: SchemaAttr[];
  /**
   * Whether users can open the data interface configuration editor. Defaults to true.
   */
  configurable?: boolean;
  /**
   * Show the configuration dialog as a read-only snapshot.
   */
  configReadOnly?: boolean;
  /**
   * Optional host-application loading treatment.
   */
  loadingElement?: ReactNode;
  loading?: boolean | undefined;
  columns?: TableCol[];
  onUpdate?: (id: string, col: string, val: unknown) => void;
  onDelete?: (id: string) => void;
  onAdd?: ((record?: DataRecord) => void) | undefined;
  createDraft?: (() => DataRecord) | undefined;
  onSave?: ((bundle: InterfaceExportBundle) => void) | (() => void);
  config?: DataTableCfgOpts;
  filter?: string | undefined;
  defaultSort?: SortingState;
  options?: Record<string, TagsOpt[]>;
  slots?: DataTableSlots;
}

/**
 * Live sorting, pagination, grouping, and column settings for a table instance.
 */
export interface DataTableUiState {
  sort: SortingState;
  page: { pageIndex: number; pageSize: number };
  collapsed: Record<string, boolean>;
  columns: { order: string[]; sizing: ColumnSizingState; visibility: Record<string, boolean> };
}

/**
 * UI settings included in saved interface snapshots.
 */
export interface DataTablePersistedUi {
  filter: string;
  columns: DataTableUiState['columns'];
}

/**
 * Data and actions required by the table toolbar controls.
 */
export interface DataTableToolbarProps {
  autosave?: boolean | undefined;
  configurable: boolean;
  configReadOnly: boolean;
  cache: MapStore<CacheRecord>;
  changeContext: ChangeDetectionCtx;
  createDraft?: (() => DataRecord) | undefined;
  data: DataRecord[];
  discardContext: DiscardActionCtx;
  fields: SchemaAttr[];
  onAdd?: ((record?: DataRecord) => void) | undefined;
  onLoad?: ((id: string) => void) | undefined;
  options: Record<string, TagsOpt[]>;
  saveContext: SaveActionCtx;
  store: MapStore<InterfaceCfg>;
  loadingElement?: ReactNode;
}

/**
 * Data and state required to render the table grid.
 */
export interface DataTableGridProps {
  columnCount: number;
  collapsed: DataTableUiState['collapsed'];
  duplicateRecord?: ((record: DataRecord) => void) | undefined;
  deleteRecord?: ((id: string) => void) | undefined;
  fields: SchemaAttr[];
  groups: [string, TableRow[]][] | null;
  loading?: boolean | undefined;
  loadingElement?: ReactNode;
  rows: TableRow[];
  setCollapsed: Dispatch<SetStateAction<DataTableUiState['collapsed']>>;
  setColumns: Dispatch<SetStateAction<DataTableUiState['columns']>>;
  sort: DataTableUiState['sort'];
  table: TableInstance<DataRecord>;
  updateSort: (sort: Array<{ id: string; desc: boolean }>) => void;
}

/**
 * Pagination state and total row count supplied to the table pager.
 */
export interface DataTablePagerProps {
  change: Dispatch<SetStateAction<PaginationState>>;
  state: PaginationState;
  total: number;
}

/**
 * Props for composing the table toolbar, grid, and pager together.
 */
export interface DataTableLayoutProps {
  grid: DataTableGridProps;
  pager: DataTablePagerProps;
  toolbar: DataTableToolbarProps;
}

/*//////////////////////////////////////////////////
SAVE CONTROLS
//////////////////////////////////////////////////*/

/**
 * State and reset callbacks needed to restore a table's initial snapshot.
 */
export interface DiscardActionCtx {
  store: MapStore<InterfaceCfg>;
  cache: MapStore<CacheRecord>;
  initialInterface: InterfaceCfg;
  initialCache: CacheRecord;
  initialUi: DataTablePersistedUi;
  baselineData: DataRecord[];
  setDraftData: (records: DataRecord[]) => void;
  setHasLocalEdits: (val: boolean) => void;
  setFilter: (val: string) => void;
  setUi: Dispatch<SetStateAction<DataTableUiState>>;
  logger?: (payload: {
    currentStore: InterfaceCfg;
    initialStore: InterfaceCfg;
    currentCache: CacheRecord;
    initialCache: CacheRecord;
  }) => void;
}

/**
 * Serializes and downloads an exported interface bundle under a filename.
 */
export type DownloadBundleFn = (bundle: InterfaceExportBundle, name: string) => void;

/**
 * Export payload and callbacks shared by the save controls.
 */
export interface SaveActionCtx {
  payload: InterfaceExportBundle;
  onSave?: ((bundle: InterfaceExportBundle) => void) | (() => void);
  onExport?: (bundle: InterfaceExportBundle) => void;
  exportName?: string;
  downloadBundle?: DownloadBundleFn;
}

/**
 * Current and baseline data compared to determine whether a save is needed.
 */
export interface ChangeDetectionCtx {
  payload: InterfaceExportBundle;
  view: InterfaceCfg;
  compareInterface?: InterfaceCfg;
  compareMutations?: DataRecord[];
  compareUi?: DataTablePersistedUi;
}

/**
 * Click and disabled state for a standalone discard control.
 */
export interface DiscardControlProps {
  onClick?: () => void;
  context?: DiscardActionCtx;
  disabled?: boolean;
}

/**
 * Click and disabled state for a standalone save control.
 */
export interface SaveControlProps {
  onClick?: () => void;
  context?: SaveActionCtx;
  disabled?: boolean;
}

/**
 * Combined save and discard controls with optional shared action contexts.
 */
export interface SaveControlsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSave'> {
  changed?: boolean | undefined;
  changeContext?: ChangeDetectionCtx | undefined;
  discard?: DiscardControlProps;
  save?: SaveControlProps;
  onDiscard?: () => void;
  onSave?: () => void;
  discardContext?: DiscardActionCtx;
  saveContext?: SaveActionCtx;
  saveDisabled?: boolean;
  discardDisabled?: boolean;
}
