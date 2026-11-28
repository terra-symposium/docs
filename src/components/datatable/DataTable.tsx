import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/index.tsx
 * Interactive data table shell composed from controller and render components.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { useDataTableController } from './core/controller.js';
// components
import { DataTableGrid } from './components/table/Grid.js';
import { Pager } from './components/table/Pager.js';
import { DataTableToolbar } from './components/table/Toolbar.js';

export { DataTableDialogCell, DataTableToggleList } from './components/field/DialogCells.js';
// prettier-ignore
export type { DataTableDialogCellProps, DataTableDialogCellRenderProps } from './components/field/DialogCells.js';
// types
import type { DataTableProps } from './core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Displays the data table with configurable list and map views.
 *
 * @param props - Table data, schema, slots, and persistence controls.
 * @returns The composed data table.
 */
export default function DataTable(props: DataTableProps): JSX.Element {
  // CONTROLLER
  // centralize table orchestration so this file only composes the render pieces
  const controller = useDataTableController(props);
  const {
    config,
    configurable = true,
    configReadOnly = false,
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
          autosave: config?.autosave,
          configurable,
          configReadOnly,
          cache: controller.cache,
          changeContext: controller.changeContext,
          createDraft,
          data,
          discardContext: controller.discardContext,
          fields: controller.fields,
          onAdd,
          onLoad: config?.onLoad,
          options: controller.options,
          saveContext: controller.saveContext,
          store: controller.store,
          loadingElement,
        }}
      />
      {/* GRID */}
      <DataTableGrid
        grid={{
          columnCount: controller.columnCount,
          collapsed: controller.ui.collapsed,
          duplicateRecord: controller.duplicateRecord,
          deleteRecord: onDelete,
          fields: controller.fields,
          groups: controller.groups,
          loading,
          loadingElement,
          rows: controller.rows,
          setCollapsed: controller.setCollapsed,
          setColumns: controller.setColumns,
          sort: controller.ui.sort,
          table: controller.table,
          updateSort: controller.updateSort,
        }}
      />
      {/* PAGER */}
      <Pager
        pager={{
          state: controller.ui.page,
          change: controller.setPage,
          total: controller.table.getPageCount(),
        }}
      />
    </div>
  );
}
