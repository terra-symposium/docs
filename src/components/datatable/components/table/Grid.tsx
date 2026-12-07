/**
 * src/components/datatable/components/table/Grid.tsx
 * Scrollable table header and body with sorting, resizing, and row actions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { extractVisibleCells, hasAccessor, resPreviewField } from '../../core/utils.js';
import { flexRender } from '@tanstack/react-table';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@terra-symposium/styling/ui';

// COMPONENTS
import {
  CtxMenu,
  CtxMenuContent,
  CtxMenuItem,
  CtxMenuSeparator,
  CtxMenuTrigger,
  ResizableGrip,
  ScrollArea,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Button,
} from '@terra-symposium/styling/ui';
import { Fragment } from 'react';

// TYPES
import type { JSX } from 'react';
import type { DataTableGridProps, TableMeta, TableRow as DataTableRow } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the grid exported for the DataTable page composition.
/**
 * Renders the scrollable table header and body.
 *
 * @param grid - Table instance, visible fields, and row action callbacks.
 *
 * @returns Scrollable grid element.
 */
export function DataTableGrid({ grid }: { grid: DataTableGridProps }): JSX.Element {
  const {
    columnCount: colCount,
    collapsed,
    duplicateRecord,
    deleteRecord,
    fields,
    groups,
    loading,
    loadingElement,
    rows,
    setCollapsed,
    setColumns: setCols,
    sort,
    table,
    updateSort,
  } = grid;

  // CONTEXT
  // Keep row-level menu focus local so the grid can highlight the row owning the open context menu.
  const [ctxRowId, setCtxRowId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const meta = table.options.meta as TableMeta | undefined;

  useEffect(() => {
    const clear = (event: PointerEvent): void => {
      const tgt = event.target as HTMLElement | null;
      if (
        !gridRef.current ||
        gridRef.current.contains(tgt) ||
        tgt?.closest(
          '[data-radix-popper-content-wrapper], [data-radix-select-content], [role="dialog"]',
        )
      )
        return;
      meta?.setCells?.((curr) => ({
        ...curr,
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
  // Share the row shell so grouped and flat tables keep identical cell interactions.

  const renderRow = useCallback(
    (row: DataTableRow, className: string): JSX.Element => (
      <TableRow
        key={row.id}
        className={cn(
          className,
          ctxRowId === row.id && 'bg-primary-2 ring-1 ring-inset ring-primary-8',
        )}
      >
        {extractVisibleCells(row).map((c): JSX.Element => (
          <CtxMenu key={c.id} onOpenChange={(open) => setCtxRowId(open ? row.id : null)}>
            <CtxMenuTrigger asChild>
              <TableCell
                className="h-8 !p-0 !text-left align-middle"
                style={{ minWidth: c.column.getSize(), width: c.column.getSize() }}
              >
                {flexRender(c.column.columnDef.cell, c.getContext())}
              </TableCell>
            </CtxMenuTrigger>
            <CtxMenuContent onClick={(event) => event.stopPropagation()}>
              {[
                {
                  label: 'Duplicate record',
                  disabled: !duplicateRecord,
                  onSelect: (): void => duplicateRecord?.(row.original),
                },
                {
                  label: 'Delete record',
                  disabled: !deleteRecord,
                  variant: 'destructive' as const,
                  onSelect: (): void => deleteRecord?.(row.original._id),
                },
              ].map((i) => (
                <CtxMenuItem
                  key={i.label}
                  disabled={i.disabled}
                  {...(i.variant ? { variant: i.variant } : {})}
                  onSelect={i.onSelect}
                >
                  {i.label}
                </CtxMenuItem>
              ))}
            </CtxMenuContent>
          </CtxMenu>
        ))}
      </TableRow>
    ),
    [ctxRowId, deleteRecord, duplicateRecord],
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
            {table.getHeaderGroups().map((g): JSX.Element => (
              <tr key={g.id} className="border-b border-primary-6">
                {g.headers.map((h): JSX.Element => {
                  const menu = {
                    all: table.getAllLeafColumns().map((c) => c.id),
                    visible: table.getVisibleLeafColumns().map((c) => c.id),
                    sortable:
                      h.id !== 'select' &&
                      (Boolean(resPreviewField(fields, h.column.id)) ||
                        hasAccessor(h.column.columnDef)),
                    index: table
                      .getVisibleLeafColumns()
                      .map((c) => c.id)
                      .indexOf(h.column.id),
                  };

                  return (
                    <CtxMenu key={h.id}>
                      <CtxMenuTrigger asChild>
                        <TableHead
                          className="relative !my-0 h-fit select-none !p-2"
                          style={{ minWidth: h.getSize(), width: h.getSize() }}
                        >
                          <div className="flex items-center gap-1.5 overflow-hidden pr-3">
                            <span className={cn(menu.sortable && 'font-bold')}>
                              {flexRender(h.column.columnDef.header, h.getContext())}
                            </span>
                          </div>
                          {h.column.getCanResize() && (
                            <div
                              className="absolute inset-y-0 right-0 z-10"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <ResizableGrip
                                className={cn(
                                  'h-full w-3 cursor-col-resize bg-transparent after:w-3',
                                  h.column.getIsResizing() && 'bg-primary-7',
                                )}
                                onDoubleClick={() => h.column.resetSize()}
                                onMouseDown={h.getResizeHandler()}
                                onTouchStart={h.getResizeHandler()}
                              />
                            </div>
                          )}
                        </TableHead>
                      </CtxMenuTrigger>

                      <CtxMenuContent onClick={(event) => event.stopPropagation()}>
                        {[
                          {
                            label: 'Sort asc',
                            disabled: !menu.sortable,
                            sort: sort.some((i) => i.id === h.column.id)
                              ? sort.map((i) => (i.id === h.column.id ? { ...i, desc: false } : i))
                              : [...sort, { id: h.column.id, desc: false }],
                          },
                          {
                            label: 'Sort desc',
                            disabled: !menu.sortable,
                            sort: sort.some((i) => i.id === h.column.id)
                              ? sort.map((i) => (i.id === h.column.id ? { ...i, desc: true } : i))
                              : [...sort, { id: h.column.id, desc: true }],
                          },
                          {
                            label: 'Clear sort',
                            disabled: !menu.sortable || !h.column.getIsSorted(),
                            sort: sort.filter((i) => i.id !== h.column.id),
                          },
                        ].map((i) => (
                          <CtxMenuItem
                            key={i.label}
                            disabled={i.disabled}
                            onSelect={() => updateSort(i.sort)}
                          >
                            {i.label}
                          </CtxMenuItem>
                        ))}

                        <CtxMenuSeparator />

                        {[
                          { label: 'Move left', target: menu.index - 1, disabled: menu.index < 1 },
                          {
                            label: 'Move right',
                            target: menu.index + 1,
                            disabled: menu.index === -1 || menu.index === menu.visible.length - 1,
                          },
                        ].map((i) => (
                          <CtxMenuItem
                            key={i.label}
                            disabled={i.disabled}
                            onSelect={() => {
                              const ids = [...menu.visible];
                              const curr = ids[menu.index];
                              const tgt = ids[i.target];
                              if (curr === undefined || tgt === undefined) return;
                              ids[menu.index] = tgt;
                              ids[i.target] = curr;
                              setCols((prev) => ({
                                ...prev,
                                order: menu.all.map((i) =>
                                  menu.visible.includes(i) ? ids.shift()! : i,
                                ),
                              }));
                            }}
                          >
                            {i.label}
                          </CtxMenuItem>
                        ))}

                        <CtxMenuItem
                          disabled={menu.visible.length < 2}
                          onSelect={() =>
                            setCols((prev) => ({
                              ...prev,
                              visibility: { ...prev.visibility, [h.column.id]: false },
                            }))
                          }
                        >
                          Hide column
                        </CtxMenuItem>
                      </CtxMenuContent>
                    </CtxMenu>
                  );
                })}
              </tr>
            ))}
          </TableHeader>

          {/* BODY */}
          <TableBody>
            {groups ? (
              // Render custom grouped cells.
              <>
                {groups.map(([l, m]): JSX.Element => (
                  <Fragment key={String(l ?? '') || 'Uncategorised'}>
                    <TableRow className="border-b border-primary-4 bg-primary-2 hover:bg-primary-2">
                      <TableCell colSpan={colCount} className="!p-0">
                        <Button
                          variant="ghost"
                          onClick={(): void =>
                            setCollapsed((prev) => ({
                              ...prev,
                              [String(l ?? '')]: !prev[String(l ?? '')],
                            }))
                          }
                          className="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-primary-12 print:pointer-events-none print:cursor-default"
                        >
                          <span>{String(l ?? '') || 'Uncategorised'}</span>
                          <span className="ml-auto text-[11px] font-medium text-primary-9">
                            {m.length}
                          </span>
                        </Button>
                      </TableCell>
                    </TableRow>
                    {!collapsed[String(l ?? '')] &&
                      m.map((r) =>
                        renderRow(r, 'group h-8 border-b border-primary-3 hover:bg-primary-2'),
                      )}
                  </Fragment>
                ))}
              </>
            ) : // Render default cells.
            rows.length ? (
              rows.map((r) =>
                renderRow(
                  r,
                  'group h-8 border-b border-primary-3 last:border-0 hover:bg-primary-2',
                ),
              )
            ) : (
              // Show the empty state when no rows match.
              <TableRow>
                <TableCell colSpan={colCount} className="h-32 text-center text-sm text-primary-10">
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
