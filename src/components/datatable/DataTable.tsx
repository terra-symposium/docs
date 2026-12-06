/**
 * src/components/datatable/DataTable.tsx
 * Composes table state with its toolbar, grid, and pager.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useDataTableController } from './core/controller.js';

// COMPONENTS
import { DataTableGrid } from './components/table/Grid.js';
import { Pager } from './components/table/Pager.js';
import { DataTableToolbar } from './components/table/Toolbar.js';

// TYPES
import type { JSX } from 'react';
import type { DataTableProps } from './core/types.js';

/*//////////////////////////////////////////////////
EXPORTS
//////////////////////////////////////////////////*/

export { DataTableDialogCell, DataTableToggleList } from './components/field/DialogCells.js';
export type {
  DataTableDialogCellProps,
  DataTableDialogCellRenderProps,
} from './components/field/DialogCells.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Displays the data table with configurable list and map views.
 *
 * @param props - Table data, schema, slots, and persistence controls.
 *
 * @returns The composed data table.
 */
// @terra-test-source docs.datatable.component.compose
export default function DataTable(props: DataTableProps): JSX.Element {
  // CONTROLLER
  // Keep table orchestration here while feature components own their rendering.

  const ctrlr = useDataTableController(props);
  const {
    config: cfg,
    configurable = true,
    configReadOnly: cfgReadOnly = false,
    createDraft,
    data,
    loading,
    loadingElement,
    onAdd,
    onDelete,
  } = props;

  // RENDER
  return (
    <div className="flex h-full flex-col">
      {/* TOOLBAR */}
      <DataTableToolbar
        toolbar={{
          autosave: cfg?.autosave,
          configurable,
          configReadOnly: cfgReadOnly,
          cache: ctrlr.cache,
          changeContext: ctrlr.changeContext,
          createDraft,
          data,
          discardContext: ctrlr.discardContext,
          fields: ctrlr.fields,
          onAdd,
          onLoad: cfg?.onLoad,
          options: ctrlr.options,
          saveContext: ctrlr.saveContext,
          store: ctrlr.store,
          loadingElement,
        }}
      />
      {/* GRID */}
      <DataTableGrid
        grid={{
          columnCount: ctrlr.columnCount,
          collapsed: ctrlr.ui.collapsed,
          duplicateRecord: ctrlr.duplicateRecord,
          deleteRecord: onDelete,
          fields: ctrlr.fields,
          groups: ctrlr.groups,
          loading,
          loadingElement,
          rows: ctrlr.rows,
          setCollapsed: ctrlr.setCollapsed,
          setColumns: ctrlr.setColumns,
          sort: ctrlr.ui.sort,
          table: ctrlr.table,
          updateSort: ctrlr.updateSort,
        }}
      />
      {/* PAGER */}
      <Pager
        pager={{ state: ctrlr.ui.page, change: ctrlr.setPage, total: ctrlr.table.getPageCount() }}
      />
    </div>
  );
}
