import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/table/Grid.tsx
 * Table header and body rendering for the data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { extractVisibleCells, hasAccessor, resolvePreviewField } from '../../core/utils.js';
import { flexRender } from '@tanstack/react-table';
import { cn } from '@terra-symposium/styling/ui';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
// icons
// prettier-ignore
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger, } from '@terra-symposium/styling/ui';
import { ResizableGrip } from '@terra-symposium/styling/ui';
import { ScrollArea } from '@terra-symposium/styling/ui';
import { Spinner } from '@terra-symposium/styling/ui';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@terra-symposium/styling/ui';
// types
import type { DataTableGridProps, TableMeta, TableRow as DataTableRow } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the scrollable table header and body.
 *
 * @param props - Table instance and UI state helpers.
 * @returns Scrollable grid element.
 */
export function DataTableGrid({ grid }: { grid: DataTableGridProps }): JSX.Element {
  // prettier-ignore
  const { columnCount, collapsed, duplicateRecord, deleteRecord, fields, groups, loading, loadingElement, rows, setCollapsed, setColumns, sort, table, updateSort, } = grid;

  // CONTEXT
  // keep row-level menu focus local so the grid can highlight the row owning the open context menu
  const [contextRowId, setContextRowId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const meta = table.options.meta as TableMeta | undefined;

  useEffect(() => {
    const clear = (event: PointerEvent): void => {
      const target = event.target as HTMLElement | null;
      if (
        !gridRef.current ||
        gridRef.current.contains(target) ||
        target?.closest(
          '[data-radix-popper-content-wrapper], [data-radix-select-content], [role="dialog"]',
        )
      )
        return;
      meta?.setCells?.((current) => ({
        ...current,
        selected: null,
        list: [],
        anchor: null,
        editing: null,
        copied: null,
      }));
    };
    document.addEventListener('pointerdown', clear);
    return () => document.removeEventListener('pointerdown', clear);
  }, [meta]);

  // ROW RENDERING
  // share the row shell so grouped and flat tables keep identical cell interactions
  const renderRow = useCallback(
    (row: DataTableRow, className: string): JSX.Element => (
      <TableRow
        key={row.id}
        className={cn(
          className,
          contextRowId === row.id && 'bg-primary-2 ring-1 ring-inset ring-primary-8',
        )}
      >
        {extractVisibleCells(row).map((cell): JSX.Element => (
          <ContextMenu key={cell.id} onOpenChange={(open) => setContextRowId(open ? row.id : null)}>
            <ContextMenuTrigger asChild>
              <TableCell
                className="h-8 !p-0 !text-left align-middle"
                style={{ minWidth: cell.column.getSize(), width: cell.column.getSize() }}
              >
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            </ContextMenuTrigger>
            <ContextMenuContent onClick={(event) => event.stopPropagation()}>
              {[
                {
                  label: 'Duplicate record',
                  disabled: !duplicateRecord,
                  onSelect: (): void => duplicateRecord?.(row.original),
                },
                {
                  label: 'Delete record',
                  disabled: !deleteRecord,
                  intent: 'destructive' as const,
                  onSelect: (): void => deleteRecord?.(row.original._id),
                },
              ].map((item) => (
                <ContextMenuItem
                  key={item.label}
                  disabled={item.disabled}
                  {...(item.intent ? { intent: item.intent } : {})}
                  onSelect={item.onSelect}
                >
                  {item.label}
                </ContextMenuItem>
              ))}
            </ContextMenuContent>
          </ContextMenu>
        ))}
      </TableRow>
    ),
    [contextRowId, deleteRecord, duplicateRecord],
  );

  if (loading)
    return (
      <div className="flex min-h-60 items-center justify-center" role="status" aria-label="Loading">
        {loadingElement ?? <Spinner />}
      </div>
    );
  return (
    <div ref={gridRef} className="flex min-h-0 flex-1">
      <ScrollArea className="relative flex-1 overflow-hidden print:h-auto print:max-h-none print:flex-none print:overflow-visible print:[&_[data-radix-scroll-area-viewport]]:h-auto print:[&_[data-radix-scroll-area-viewport]]:max-h-none print:[&_[data-radix-scroll-area-viewport]]:overflow-visible">
        <Table
          className="relative w-full"
          style={{ tableLayout: 'fixed', minWidth: '100%', width: table.getTotalSize() }}
        >
          <TableHeader className="sticky top-0 z-10 !my-0 h-fit bg-primary-3 !py-0 shadow-sm">
            {table.getHeaderGroups().map((group): JSX.Element => (
              <tr key={group.id} className="border-b border-primary-6">
                {group.headers.map((header): JSX.Element => {
                  const menu = {
                    all: table.getAllLeafColumns().map((column) => column.id),
                    visible: table.getVisibleLeafColumns().map((column) => column.id),
                    sortable:
                      header.id !== 'select' &&
                      (Boolean(resolvePreviewField(fields, header.column.id)) ||
                        hasAccessor(header.column.columnDef)),
                    index: table
                      .getVisibleLeafColumns()
                      .map((column) => column.id)
                      .indexOf(header.column.id),
                  };

                  return (
                    <ContextMenu key={header.id}>
                      <ContextMenuTrigger asChild>
                        <TableHead
                          className="relative !my-0 h-fit select-none !p-2"
                          style={{ minWidth: header.getSize(), width: header.getSize() }}
                        >
                          <div className="flex items-center gap-1.5 overflow-hidden pr-3">
                            <span className={cn(menu.sortable && 'font-bold')}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                          </div>
                          {header.column.getCanResize() && (
                            <div
                              className="absolute inset-y-0 right-0 z-10"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <ResizableGrip
                                className={cn(
                                  'h-full w-3 cursor-col-resize bg-transparent after:w-3',
                                  header.column.getIsResizing() && 'bg-primary-7',
                                )}
                                onDoubleClick={() => header.column.resetSize()}
                                onMouseDown={header.getResizeHandler()}
                                onTouchStart={header.getResizeHandler()}
                              />
                            </div>
                          )}
                        </TableHead>
                      </ContextMenuTrigger>

                      <ContextMenuContent onClick={(event) => event.stopPropagation()}>
                        {[
                          {
                            label: 'Sort asc',
                            disabled: !menu.sortable,
                            sort: sort.some((item) => item.id === header.column.id)
                              ? sort.map((item) =>
                                  item.id === header.column.id ? { ...item, desc: false } : item,
                                )
                              : [...sort, { id: header.column.id, desc: false }],
                          },
                          {
                            label: 'Sort desc',
                            disabled: !menu.sortable,
                            sort: sort.some((item) => item.id === header.column.id)
                              ? sort.map((item) =>
                                  item.id === header.column.id ? { ...item, desc: true } : item,
                                )
                              : [...sort, { id: header.column.id, desc: true }],
                          },
                          {
                            label: 'Clear sort',
                            disabled: !menu.sortable || !header.column.getIsSorted(),
                            sort: sort.filter((item) => item.id !== header.column.id),
                          },
                        ].map((item) => (
                          <ContextMenuItem
                            key={item.label}
                            disabled={item.disabled}
                            onSelect={() => updateSort(item.sort)}
                          >
                            {item.label}
                          </ContextMenuItem>
                        ))}

                        <ContextMenuSeparator />

                        {[
                          {
                            label: 'Move left',
                            target: menu.index - 1,
                            disabled: menu.index < 1,
                          },
                          {
                            label: 'Move right',
                            target: menu.index + 1,
                            disabled: menu.index === -1 || menu.index === menu.visible.length - 1,
                          },
                        ].map((item) => (
                          <ContextMenuItem
                            key={item.label}
                            disabled={item.disabled}
                            onSelect={() => {
                              const ids = [...menu.visible];
                              const current = ids[menu.index];
                              const target = ids[item.target];
                              if (current === undefined || target === undefined) return;
                              ids[menu.index] = target;
                              ids[item.target] = current;
                              setColumns((previous) => ({
                                ...previous,
                                order: menu.all.map((id) =>
                                  menu.visible.includes(id) ? ids.shift()! : id,
                                ),
                              }));
                            }}
                          >
                            {item.label}
                          </ContextMenuItem>
                        ))}

                        <ContextMenuItem
                          disabled={menu.visible.length < 2}
                          onSelect={() =>
                            setColumns((previous) => ({
                              ...previous,
                              visibility: {
                                ...previous.visibility,
                                [header.column.id]: false,
                              },
                            }))
                          }
                        >
                          Hide column
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenu>
                  );
                })}
              </tr>
            ))}
          </TableHeader>

          {/* BODY */}
          <TableBody>
            {groups ? (
              // custom grouped cells
              <>
                {groups.map(([label, members]): JSX.Element => (
                  <Fragment key={String(label ?? '') || 'Uncategorised'}>
                    <TableRow className="border-b border-primary-4 bg-primary-2 hover:bg-primary-2">
                      <TableCell colSpan={columnCount} className="!p-0">
                        <button
                          onClick={(): void =>
                            setCollapsed((previous) => ({
                              ...previous,
                              [String(label ?? '')]: !previous[String(label ?? '')],
                            }))
                          }
                          className="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-primary-12 print:pointer-events-none print:cursor-default"
                        >
                          <span>{String(label ?? '') || 'Uncategorised'}</span>
                          <span className="ml-auto text-[11px] font-medium text-primary-9">
                            {members.length}
                          </span>
                        </button>
                      </TableCell>
                    </TableRow>
                    {!collapsed[String(label ?? '')] &&
                      members.map((row) =>
                        renderRow(row, 'group h-8 border-b border-primary-3 hover:bg-primary-2'),
                      )}
                  </Fragment>
                ))}
              </>
            ) : // default cells
            rows.length ? (
              rows.map((row) =>
                renderRow(
                  row,
                  'group h-8 border-b border-primary-3 last:border-0 hover:bg-primary-2',
                ),
              )
            ) : (
              // no results
              <TableRow>
                <TableCell
                  colSpan={columnCount}
                  className="h-32 text-center text-sm text-primary-10"
                >
                  No results found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
}
