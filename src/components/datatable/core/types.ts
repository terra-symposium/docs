/**
 * astro/src/pages/docs/custom/datatable/core/types.ts
 *
 * Centralising these interfaces keeps runtime modules focused on behaviour while
 * preventing duplicate structural definitions across the package.
 */

import type {
  Cell as TableInstanceCell,
  ColumnSizingState,
  ColumnDef,
  PaginationState,
  Row,
  SortingState,
} from '@tanstack/react-table';
import type { Dispatch, HTMLAttributes, ReactNode, SetStateAction } from 'react';
import type { MapStore } from 'nanostores';

/*//////////////////////////////////////////////////
BASIC TYPES
//////////////////////////////////////////////////*/

export type MergeMode = 'upsert' | 'patch' | 'append';

export type AttributeType =
  'text' | 'number' | 'boolean' | 'date' | 'select' | 'image' | 'phone' | 'url';

export type TagsOption = {
  label: string;
  value: string;
};

export interface FilterState {
  query?: string;
}

/*//////////////////////////////////////////////////
SCHEMA
//////////////////////////////////////////////////*/

export interface SchemaAttribute {
  name: string;
  type: AttributeType;
  preview?: boolean;
  hidden?: boolean;
  removable?: boolean;
  transforms?: Record<string, string>;
  sources?: Record<
    string,
    {
      mode: MergeMode;
      mergeKey?: boolean;
      default?: string;
      override?: string;
    }
  >;
  options?: string[];
  aliases?: Record<string, string>;
  multiple?: boolean;
  dynamic?: {
    index: string;
    label: string;
    value: string;
  };
}

export interface ViewGroup {
  id: string;
  label: string;
  fields: string[];
}

export interface ViewConfig {
  groups: ViewGroup[];
}

export interface DataSource {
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

export interface InterfaceConfig {
  sources: DataSource[];
  fields: SchemaAttribute[];
  mergeKey: string;
  view?: ViewConfig | undefined;
}

export interface SubEditorProps {
  store: MapStore<InterfaceConfig>;
}

/*//////////////////////////////////////////////////
DATA
//////////////////////////////////////////////////*/

export interface DataRecord {
  _id: string;
  [key: string]: unknown;
}

export interface FieldOption {
  name: string;
  label: string;
}

export interface SourceGroups {
  native: string[];
  inputs: string[];
}

export interface SourceEditorState {
  active: string | null;
  fields: SchemaAttribute[];
  groups: SourceGroups;
  loading: boolean;
  preview: unknown[];
  source?: DataSource | undefined;
  sources: DataSource[];
}

export interface SourceEditorActions {
  removeVirtualField: (key: string) => void;
  renameVirtualField: (oldKey: string, newKey: string) => void;
  setActive: (id: string) => void;
  updateSource: (patch: Partial<DataSource>) => void;
  updateSourceConfig: (section: 'overrides' | 'defaults', key: string, value: string) => void;
  updateSourceMapping: (key: string, value?: string) => void;
}

export interface SourceEditorProps {
  actions: SourceEditorActions;
  state: SourceEditorState;
}

export type TableColumn = ColumnDef<DataRecord, unknown>;
export type TableRow = Row<DataRecord>;
export type TableRowCell = TableInstanceCell<DataRecord, unknown>;

export interface TableCellState {
  rowId: string;
  columnId: string;
}

export interface TableCellsState {
  selected: TableCellState | null;
  list: TableCellState[];
  anchor: TableCellState | null;
  editing: TableCellState | null;
  copied: TableCellState | null;
}

export interface TableMeta {
  update?: (id: string, column: string, value: unknown) => void;
  options: Record<string, TagsOption[]>;
  cells: TableCellsState;
  setCells?: Dispatch<SetStateAction<TableCellsState>>;
  undo?: () => void;
  redo?: () => void;
}

export type EditorField = SchemaAttribute & {
  index: number;
};

/*//////////////////////////////////////////////////
CACHE
//////////////////////////////////////////////////*/

export interface PatchBundle {
  updates: unknown[];
}

export type CacheBucket = unknown[] | PatchBundle;

export type CacheRecord = Record<string, CacheBucket>;

/*//////////////////////////////////////////////////
EXPORT BUNDLES
//////////////////////////////////////////////////*/

export interface InterfaceExportBundle {
  schema: SchemaAttribute[];
  updates: DataRecord[];
  local?: DataRecord[] | undefined;
  ui: DataTablePersistedUi;
  interface: InterfaceConfig;
}

export interface InterfaceExportOptions {
  configuration: InterfaceConfig;
  data: DataRecord[];
  original: DataRecord[];
  local?: DataRecord[] | undefined;
  ui: DataTablePersistedUi;
  schema?: SchemaAttribute[];
  persist?: ((record: DataRecord, attribute: SchemaAttribute) => boolean) | undefined;
}

export interface RecordDiffOptions {
  data: DataRecord[];
  original: DataRecord[];
  schema: SchemaAttribute[];
  mergeKey: string;
  persist?: ((record: DataRecord, attribute: SchemaAttribute) => boolean) | undefined;
}

/*//////////////////////////////////////////////////
DATATABLE COMPONENT CONTRACTS
//////////////////////////////////////////////////*/

export type DataTableSlots = Record<string, (row: DataRecord) => ReactNode>;

export interface DataTableConfigOptions {
  autosave?: boolean | undefined;
  interface?: InterfaceConfig;
  cache?: Record<string, unknown>;
  onLoad?: ((id: string) => void) | undefined;
  original?: DataRecord[];
  local?: DataRecord[] | undefined;
  mutations?: DataRecord[];
  initialUi?: DataTablePersistedUi;
  exportName?: string;
  onExport?: (bundle: InterfaceExportBundle) => void;
  persist?: ((record: DataRecord, attribute: SchemaAttribute) => boolean) | undefined;
}

export interface DataTableProps {
  data: DataRecord[];
  schema: SchemaAttribute[];
  /** Whether users can open the data interface configuration editor. Defaults to true. */
  configurable?: boolean;
  /** Show the configuration dialog as a read-only snapshot. */
  configReadOnly?: boolean;
  /** Optional host-application loading treatment. */
  loadingElement?: import('react').ReactNode;
  loading?: boolean | undefined;
  columns?: TableColumn[];
  onUpdate?: (id: string, column: string, value: unknown) => void;
  onDelete?: (id: string) => void;
  onAdd?: ((record?: DataRecord) => void) | undefined;
  createDraft?: (() => DataRecord) | undefined;
  onSave?: ((bundle: InterfaceExportBundle) => void) | (() => void);
  config?: DataTableConfigOptions;
  filter?: string | undefined;
  defaultSort?: SortingState;
  options?: Record<string, TagsOption[]>;
  slots?: DataTableSlots;
}

export interface DataTableUiState {
  sort: SortingState;
  page: {
    pageIndex: number;
    pageSize: number;
  };
  collapsed: Record<string, boolean>;
  columns: {
    order: string[];
    sizing: ColumnSizingState;
    visibility: Record<string, boolean>;
  };
}

export interface DataTablePersistedUi {
  filter: string;
  columns: DataTableUiState['columns'];
}

export interface DataTableToolbarProps {
  autosave?: boolean | undefined;
  configurable: boolean;
  configReadOnly: boolean;
  cache: MapStore<CacheRecord>;
  changeContext: ChangeDetectionContext;
  createDraft?: (() => DataRecord) | undefined;
  data: DataRecord[];
  discardContext: DiscardActionContext;
  fields: SchemaAttribute[];
  onAdd?: ((record?: DataRecord) => void) | undefined;
  onLoad?: ((id: string) => void) | undefined;
  options: Record<string, TagsOption[]>;
  saveContext: SaveActionContext;
  store: MapStore<InterfaceConfig>;
  loadingElement?: import('react').ReactNode;
}

export interface DataTableGridProps {
  columnCount: number;
  collapsed: DataTableUiState['collapsed'];
  duplicateRecord?: ((record: DataRecord) => void) | undefined;
  deleteRecord?: ((id: string) => void) | undefined;
  fields: SchemaAttribute[];
  groups: [string, TableRow[]][] | null;
  loading?: boolean | undefined;
  loadingElement?: import('react').ReactNode;
  rows: TableRow[];
  setCollapsed: Dispatch<SetStateAction<DataTableUiState['collapsed']>>;
  setColumns: Dispatch<SetStateAction<DataTableUiState['columns']>>;
  sort: DataTableUiState['sort'];
  table: import('@tanstack/react-table').Table<DataRecord>;
  updateSort: (sort: Array<{ id: string; desc: boolean }>) => void;
}

export interface DataTablePagerProps {
  change: Dispatch<SetStateAction<PaginationState>>;
  state: PaginationState;
  total: number;
}

export interface DataTableLayoutProps {
  grid: DataTableGridProps;
  pager: DataTablePagerProps;
  toolbar: DataTableToolbarProps;
}

/*//////////////////////////////////////////////////
SAVE CONTROLS
//////////////////////////////////////////////////*/

export interface DiscardActionContext {
  store: MapStore<InterfaceConfig>;
  cache: MapStore<CacheRecord>;
  initialInterface: InterfaceConfig;
  initialCache: CacheRecord;
  initialUi: DataTablePersistedUi;
  baselineData: DataRecord[];
  setDraftData: (records: DataRecord[]) => void;
  setHasLocalEdits: (value: boolean) => void;
  setFilter: (value: string) => void;
  setUi: Dispatch<SetStateAction<DataTableUiState>>;
  logger?: (payload: {
    currentStore: InterfaceConfig;
    initialStore: InterfaceConfig;
    currentCache: CacheRecord;
    initialCache: CacheRecord;
  }) => void;
}

export type DownloadBundleFn = (bundle: InterfaceExportBundle, name: string) => void;

export interface SaveActionContext {
  payload: InterfaceExportBundle;
  onSave?: ((bundle: InterfaceExportBundle) => void) | (() => void);
  onExport?: (bundle: InterfaceExportBundle) => void;
  exportName?: string;
  downloadBundle?: DownloadBundleFn;
}

export interface ChangeDetectionContext {
  payload: InterfaceExportBundle;
  view: InterfaceConfig;
  compareInterface?: InterfaceConfig;
  compareMutations?: DataRecord[];
  compareUi?: DataTablePersistedUi;
}

export interface DiscardControlProps {
  onClick?: () => void;
  context?: DiscardActionContext;
  disabled?: boolean;
}

export interface SaveControlProps {
  onClick?: () => void;
  context?: SaveActionContext;
  disabled?: boolean;
}

export interface SaveControlsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSave'> {
  changed?: boolean | undefined;
  changeContext?: ChangeDetectionContext | undefined;
  discard?: DiscardControlProps;
  save?: SaveControlProps;
  onDiscard?: () => void;
  onSave?: () => void;
  discardContext?: DiscardActionContext;
  saveContext?: SaveActionContext;
  saveDisabled?: boolean;
  discardDisabled?: boolean;
}
