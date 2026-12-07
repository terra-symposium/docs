/**
 * src/components/datatable/components/field/Inputs.tsx
 * Schema-aware display, editing, selection, and clipboard behavior for table fields.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { format } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
import { res, toBoolean, toDate, toStr, valid } from '../../core/utils.js';
import { cn } from '@terra-symposium/styling/ui';

// COMPONENTS
import {
  Badge,
  Button,
  Calendar,
  Cmd,
  CmdEmpty,
  CmdGroup,
  CmdInput,
  CmdItem,
  CmdList,
  Dialog,
  DialogContent,
  DialogTrigger,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectVal,
  Switch,
} from '@terra-symposium/styling/ui';
import {
  Checkmark as CheckIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@carbon/icons-react';

// DATA
import { FLEX_ITEMS_CENTER_GAP_2_CLASS } from '../../class-names.js';

// TYPES
import type { JSX } from 'react';
import type { CellContext, Table as ReactTable } from '@tanstack/react-table';
import type {
  DataRecord,
  SchemaAttr,
  TableCellState,
  TableMeta,
  TagsOpt,
} from '../../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the Field props contract named independently of its implementation.
/**
 * Values and callbacks used to render and edit a schema field.
 */
interface FieldProps {
  value: unknown;
  attribute: SchemaAttr;
  record?: DataRecord | undefined;
  options?: Record<string, TagsOpt[]>;
  update?: ((val: unknown) => void) | undefined;
  table?: boolean | undefined;
  editing?: boolean;
  editingChange?: ((editing: boolean) => void) | undefined;
}

// hygiene-ignore single-use -- Keep the tag picker props contract named for its component boundary.
/**
 * Values and callbacks for a multi-value tag selector.
 */
interface TagsProps {
  value: string[];
  options: TagsOpt[];
  onChange: (val: string[]) => void;
  table?: boolean | undefined;
}

// hygiene-ignore single-use -- Keep the date picker props contract named for its component boundary.
/**
 * Values and callbacks for an editable date field.
 */
interface DateSelectProps {
  value: unknown;
  onChange: (val: string) => void;
  table?: boolean | undefined;
  clearable?: boolean;
  openOnMount?: boolean | undefined;
  editingChange?: ((editing: boolean) => void) | undefined;
}

// hygiene-ignore single-use -- Keep the image preview props contract named for its component boundary.
/**
 * Source and rendering context for an image preview.
 */
interface ImgPreviewProps {
  source: string;
  record?: DataRecord | undefined;
  table?: boolean | undefined;
}

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

const EMPTY = '—';

// hygiene-ignore single-use -- Cache locale-derived labels once instead of rebuilding them per picker.
const DATE_MONTHS = Array.from({ length: 12 }, (_, m) =>
  new Date(2026, m, 1).toLocaleString('default', { month: 'short' }),
);

// hygiene-ignore single-use -- Cache the shared year range instead of rebuilding it per picker.
const DATE_YEARS = Array.from({ length: 201 }, (_, i) => 1900 + i);

/**
 * Resolve Website media routes from Studio without changing persisted source values.
 *
 * @param src - Stored media path or absolute URL.
 *
 * @returns Absolute URL for API paths, otherwise the original source.
 */
const mediaSrc = (src: string): string => {
  if (!src.startsWith('/api/')) return src;
  return new URL(src, window.location.origin).href;
};

/**
 * Returns the empty value used when clearing a field.
 *
 * @param attr - Schema rules that determine the field's empty shape.
 *
 * @returns An empty array for multi-value fields or an empty string otherwise.
 */
const clearedVal = (attr: SchemaAttr): unknown => (attr.multiple || attr.dynamic ? [] : '');

/**
 * Checks whether a media path refers to a stimulus video.
 *
 * @param src - Stored media path or URL.
 *
 * @returns `true` for stimulus video routes.
 */
const stimulusPreview = (src: string): boolean => src.includes('/api/media/stimulus?id=');

/**
 * Normalizes a date to the first day of its month.
 *
 * @param val - Date to normalize, or `null`/`undefined` for the current month.
 *
 * @returns The first day of the selected month.
 */
const monthDate = (val?: Date | null): Date =>
  new Date((val ?? new Date()).getFullYear(), (val ?? new Date()).getMonth(), 1);

/**
 * Compares a selected-cell reference with a row and column pair.
 *
 * @param cell - Cell state to check.
 * @param rowId - Target row identifier.
 * @param colId - Target column identifier.
 *
 * @returns `true` when both identifiers match.
 */
const matchesCell = (
  cell: TableCellState | null | undefined,
  rowId: string,
  colId: string,
): boolean => cell?.rowId === rowId && cell?.columnId === colId;

/**
 * Checks whether the multi-selection contains a row and column pair.
 *
 * @param cells - Current selected cells, if any.
 * @param rowId - Target row identifier.
 * @param colId - Target column identifier.
 *
 * @returns `true` when the cell is in the selection.
 */
const hasSelectedCell = (
  cells: TableCellState[] | undefined,
  rowId: string,
  colId: string,
): boolean => (cells ?? []).some((c) => c.rowId === rowId && c.columnId === colId);

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Displays the shared empty state for field values.
 *
 * @param table - Whether the empty state should fill a table cell.
 *
 * @returns The table-aware empty value element.
 */
function Empty({ table = false }: { table?: boolean | undefined }): JSX.Element {
  return (
    <span
      className={cn(
        'text-xs text-primary-9',
        table && 'flex min-h-7 w-full items-center truncate px-1',
      )}
    >
      {EMPTY}
    </span>
  );
}

// hygiene-ignore single-use -- Keep value serialization separate from the clipboard event adapter.
/**
 * Serializes a cell value for clipboard writes.
 *
 * @param val - Current value stored in the cell.
 * @param attr - Schema rules used to serialize the value.
 *
 * @returns Clipboard-safe text representation.
 */
function copyVal(val: unknown, attr: SchemaAttr): string {
  if (attr.multiple || attr.dynamic)
    return (Array.isArray(val) ? val : val ? [val] : []).map(toStr).filter(Boolean).join(', ');
  return val == null || val === ''
    ? ''
    : attr.type === 'boolean'
      ? String(toBoolean(val))
      : toStr(val);
}

/**
 * Coerces pasted clipboard text into a schema-compatible value.
 *
 * @param text - Clipboard text to parse.
 * @param attr - Schema rules used to parse the value.
 *
 * @returns A value suitable for the field's schema type.
 */
function pasteVal(text: string, attr: SchemaAttr): unknown {
  const next = text.trim();
  if (!next) return clearedVal(attr);
  if (attr.multiple || attr.dynamic)
    return next
      .split(/[\n,]/)
      .map((v) => v.trim())
      .filter(Boolean);
  if (attr.type === 'boolean') return ['true', '1', 'yes'].includes(next.toLowerCase());
  if (attr.type === 'number') return Number.isFinite(Number(next)) ? Number(next) : '';
  return next;
}

/**
 * Finds the visible cell reached by moving from a current cell.
 *
 * @param table - Table model providing visible rows and columns.
 * @param rowId - Starting row identifier.
 * @param colId - Starting column identifier.
 * @param dr - Row movement in cells.
 * @param dc - Column movement in cells.
 *
 * @returns The clamped destination cell, or `null` if the start is missing.
 */
function nextCell(
  table: ReactTable<DataRecord>,
  rowId: string,
  colId: string,
  dr: number,
  dc: number,
): TableCellState | null {
  const rows = table.getRowModel().rows;
  const ids = table.getVisibleLeafColumns().map((c) => c.id);
  const r = rows.findIndex((e) => e.original._id === rowId);
  const c = ids.indexOf(colId);
  if (r === -1 || c === -1) return null;
  const nr = rows[Math.max(0, Math.min(rows.length - 1, r + dr))];
  const nc = ids[Math.max(0, Math.min(ids.length - 1, c + dc))];
  return nr && nc ? { rowId: toStr(nr.original._id), columnId: nc } : null;
}

/**
 * Lists the cells between two row endpoints in one column.
 *
 * @param table - Table model providing the current visible row order.
 * @param anchor - First endpoint of the selected range.
 * @param tgt - Second endpoint of the selected range.
 *
 * @returns Cells in the inclusive range, or an empty list across columns.
 */
function cellRange(
  table: ReactTable<DataRecord>,
  anchor: TableCellState,
  tgt: TableCellState,
): TableCellState[] {
  if (anchor.columnId !== tgt.columnId) return [];
  const rows = table.getRowModel().rows.map((e) => toStr(e.original._id));
  const s = rows.indexOf(anchor.rowId),
    e = rows.indexOf(tgt.rowId);
  return s === -1 || e === -1
    ? []
    : rows
        .slice(Math.min(s, e), Math.max(s, e) + 1)
        .map((r) => ({ rowId: r, columnId: anchor.columnId }));
}


/**
 * Renders a schema-aware table cell.
 *
 * @param ctx - React Table cell context payload.
 *
 * @returns Table cell element.
 */
export function Cell(ctx: CellContext<DataRecord, unknown>): JSX.Element {
  const { getValue: getVal, row, column: col, table } = ctx;
  const colId = col.id,
    meta = table.options.meta as TableMeta,
    attr = col.columnDef.meta as SchemaAttr;
  const rowId = toStr(row.original._id),
    cell = { rowId, columnId: colId },
    cells = meta?.cells,
    cellRef = useRef<HTMLDivElement>(null);
  const selected = matchesCell(cells?.selected, rowId, colId),
    multi = hasSelectedCell(cells?.list, rowId, colId);
  const editing = matchesCell(cells?.editing, rowId, colId),
    copied = matchesCell(cells?.copied, rowId, colId);
  const region = multi ? (cells?.list ?? []).filter((e) => e.columnId === colId) : [];
  const ids = table.getRowModel().rows.map((e) => toStr(e.original._id));
  const index = ids.indexOf(rowId);
  // hygiene-ignore single-use -- Name the selected-range edges before mapping them to border styles.
  const top = multi && !region.some((e) => e.rowId === ids[index - 1]);
  // hygiene-ignore single-use -- Keep the lower edge paired with the upper edge for selection styling.
  const bottom = multi && !region.some((e) => e.rowId === ids[index + 1]);
  const write = meta?.update ? (val: unknown) => meta.update?.(rowId, colId, val) : undefined;
  const focusCell = (): void => {
    const element = cellRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    // hygiene-ignore single-use -- Group the viewport bounds check under the behavior it controls.
    const visible =
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth;
    try {
      element.focus({ preventScroll: true });
    } catch {
      element.focus();
    }
    if (!visible) element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const patch = (
    next: Partial<TableMeta['cells']> | ((curr: TableMeta['cells']) => Partial<TableMeta['cells']>),
  ) =>
    meta?.setCells?.((curr) => ({ ...curr, ...(typeof next === 'function' ? next(curr) : next) }));
  const focus = (s: TableCellState, l: TableCellState[] = [s], a: TableCellState = s) =>
    patch({ selected: s, list: l, anchor: a, copied: null });
  const startEdit = () => {
    patch({ selected: cell, list: [cell], anchor: cell, editing: cell, copied: null });
    focusCell();
  };

  useEffect(() => {
    if (selected && !editing) focusCell();
  }, [editing, selected]);

  return (
    <div
      ref={cellRef}
      role="gridcell"
      tabIndex={0}
      className={cn(
        'flex size-full items-center overflow-hidden p-0.5 outline-none',
        multi &&
          'relative bg-primary-2 after:pointer-events-none after:absolute after:inset-0 after:border-x-2 after:border-primary-8',
        multi && top && 'after:border-t-2',
        multi && bottom && 'after:border-b-2',
        (selected || editing) && !multi && 'bg-primary-3 ring-2 ring-inset ring-primary-8',
        copied &&
          !multi &&
          'relative after:pointer-events-none after:absolute after:inset-[2px] after:border after:border-dashed after:border-primary-8',
        !selected && !editing && !copied && !multi && 'hover:bg-primary-3',
      )}
      onClick={(e) => {
        if (e.shiftKey && cells?.anchor?.columnId === colId)
          patch({ selected: cell, list: cellRange(table, cells.anchor, cell), copied: null });
        else if ((e.metaKey || e.ctrlKey) && !e.altKey) {
          const seed =
            cells?.anchor?.columnId === colId
              ? (cells?.list.filter((e) => e.columnId === colId) ?? [cells.anchor])
              : [cell];
          patch({
            anchor: cells?.anchor?.columnId === colId ? cells.anchor : cell,
            list: hasSelectedCell(seed, rowId, colId) ? seed : [...seed, cell],
            selected: cell,
            copied: null,
          });
        } else focus(cell);
        focusCell();
      }}
      onDoubleClick={() => {
        focus(cell);
        startEdit();
      }}
      onKeyDownCapture={(e) => {
        if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) meta?.redo?.();
          else meta?.undo?.();
          return;
        }
        if (!write || editing) return;
        if (e.shiftKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
          const t = nextCell(table, rowId, colId, e.key === 'ArrowUp' ? -1 : 1, 0);
          if (t)
            patch((c) => ({
              anchor: c.anchor ?? cell,
              list: cellRange(table, c.anchor ?? cell, t),
              selected: t,
              copied: null,
            }));
        } else if (e.key === 'ArrowUp') focus(nextCell(table, rowId, colId, -1, 0) ?? cell);
        else if (e.key === 'ArrowDown') focus(nextCell(table, rowId, colId, 1, 0) ?? cell);
        else if (e.key === 'ArrowLeft') focus(nextCell(table, rowId, colId, 0, -1) ?? cell);
        else if (e.key === 'ArrowRight') focus(nextCell(table, rowId, colId, 0, 1) ?? cell);
        else if (e.key === 'Enter') startEdit();
        else if (['Backspace', 'Delete'].includes(e.key)) write(clearedVal(attr));
      }}
      onCopy={(e) => {
        e.preventDefault();
        e.clipboardData.setData('text/plain', copyVal(getVal(), attr));
        patch({ copied: cell });
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        (multi ? (cells?.list ?? [cell]) : [cell]).forEach((c) =>
          meta.update?.(c.rowId, c.columnId, pasteVal(text, attr)),
        );
      }}
    >
      <div
        className="flex size-full min-w-0 items-center"
        onClick={(e) => {
          e.stopPropagation();
          focus(cell);
          focusCell();
        }}
      >
        <Field
          value={getVal()}
          attribute={attr}
          record={row.original}
          options={meta?.options}
          update={write}
          editing={editing}
          editingChange={(n) => !n && patch({ editing: null })}
          table
        />
      </div>
    </div>
  );
}

// hygiene-ignore single-use -- Keep the stateful date picker as a component boundary inside Field.
/**
 * Displays the date picker used by date fields in table and form contexts.
 *
 * @param val - Current cell value.
 * @param onChange - Persists the selected or cleared date.
 * @param table - Whether the picker is rendered inside a table cell.
 * @param clearable - Whether the current date can be cleared.
 * @param openOnMount - Whether to open the picker when it mounts.
 * @param editingChange - Notifies the cell when editing begins or ends.
 *
 * @returns Popover-backed date picker.
 */
function DateSelect({
  value: val,
  onChange,
  table,
  clearable = true,
  openOnMount,
  editingChange,
}: DateSelectProps): JSX.Element {
  const [open, setOpen] = useState(openOnMount ?? false);
  const navigating = useRef(false);
  const date = useMemo(() => toDate(val), [val]);
  const [month, setMonth] = useState(() => monthDate(date));
  const close = () => {
    setOpen(false);
    editingChange?.(false);
  };
  const shiftMonth = (delta: number): void => {
    navigating.current = true;
    setOpen(true);
    setMonth((curr) => new Date(curr.getFullYear(), curr.getMonth() + delta, 1));
    window.setTimeout(() => {
      navigating.current = false;
    }, 0);
  };

  useEffect(() => {
    if (openOnMount) setOpen(true);
  }, [openOnMount]);

  useEffect(() => {
    setMonth(monthDate(date));
  }, [date]);

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(n) => {
        if (n) setOpen(true);
        else if (!navigating.current) close();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant={table ? 'ghost' : 'outline'}
          size="xs"
          className={cn(
            'px-1 font-medium',
            table && 'h-7 w-full justify-start bg-transparent shadow-none',
            !table && 'h-8 border-primary-5 bg-white px-3 shadow-none',
            !date && 'text-primary-9',
          )}
        >
          {date ? format(date, 'MMM d, yyyy') : EMPTY}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <Select
            value={String(month.getMonth())}
            onValueChange={(n) => setMonth(new Date(month.getFullYear(), Number(n), 1))}
          >
            <SelectTrigger className="h-7 flex-1">
              <SelectVal />
            </SelectTrigger>
            <SelectContent>
              {DATE_MONTHS.map((l, i) => (
                <SelectItem key={l} value={String(i)}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(month.getFullYear())}
            onValueChange={(n) => setMonth(new Date(Number(n), month.getMonth(), 1))}
          >
            <SelectTrigger className="h-7 w-24">
              <SelectVal />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {DATE_YEARS.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={() => shiftMonth(1)}
          >
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
        <Calendar
          mode="single"
          month={month}
          selected={date ?? undefined}
          onMonthChange={(m) => setMonth(monthDate(m))}
          onSelect={(s) => {
            onChange(s?.toISOString() ?? '');
            close();
          }}
          className="p-0"
          classNames={{ month_caption: 'hidden', nav: 'hidden' }}
          autoFocus
        />
        <div className="mt-1 flex w-full items-center border-t pt-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              onChange(new Date().toISOString());
              close();
            }}
          >
            Today
          </Button>
          {clearable && (
            <Button
              variant="ghost"
              size="xs"
              className="ml-auto"
              disabled={!date}
              onClick={() => {
                onChange('');
                close();
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// hygiene-ignore single-use -- Keep media loading and preview dialogs isolated from field selection logic.
/**
 * Displays an image preview for table and form contexts.
 *
 * @param src - Stored image or video source.
 * @param record - Optional owning record for media metadata.
 * @param table - Whether to show the expanded dialog preview.
 *
 * @returns Preview element or the shared empty state.
 */
function ImgPreview({ source: src, record, table }: ImgPreviewProps): JSX.Element {
  const [ratio, setRatio] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const previewSrc = mediaSrc(src);

  useEffect(() => {
    setRatio(null);
    setLoaded(false);
  }, [src]);

  if (!src) return <Empty table={table} />;
  if (stimulusPreview(src))
    return table ? (
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="ghost" className="h-6 px-1 text-xs font-normal">
            Stimulus
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-4xl overflow-hidden p-0">
          <div className="grid gap-0 md:grid-cols-[minmax(0,1.3fr)_minmax(18rem,.7fr)]">
            <div className="bg-primary-12">
              <video
                src={previewSrc}
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="aspect-square w-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-4 bg-primary-1 p-6">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-10">
                Transcript
              </div>
              <p className="text-sm/6 text-primary-11">{toStr(record?.Content) || EMPTY}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    ) : (
      <div className={FLEX_ITEMS_CENTER_GAP_2_CLASS}>
        <span className="rounded border border-primary-6 px-2 py-1 text-xs font-medium">
          Stimulus
        </span>
        <span className="truncate text-xs">{src}</span>
      </div>
    );
  return table ? (
    <Dialog>
      <DialogTrigger asChild>
        <img
          src={previewSrc}
          className="h-6 cursor-zoom-in object-cover hover:opacity-80"
          onLoad={(event) =>
            setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)
          }
        />
      </DialogTrigger>
      <DialogContent className="max-w-3xl p-0">
        <div className="flex items-center justify-center bg-primary-1/40 p-2">
          <div
            className="relative w-full max-w-[calc(70vh*2)] overflow-hidden rounded-md bg-primary-2/60"
            style={{ aspectRatio: src.includes('/api/media/testimonial') ? 1 : (ratio ?? 16 / 9) }}
          >
            {!loaded && <div className="absolute inset-0 animate-pulse bg-primary-3/60" />}
            <img
              src={previewSrc}
              className={cn(
                'absolute inset-0 size-full object-contain transition-opacity',
                loaded ? 'opacity-100' : 'opacity-0',
              )}
              onLoad={(event) => {
                setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight);
                setLoaded(true);
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  ) : (
    <div className={FLEX_ITEMS_CENTER_GAP_2_CLASS}>
      <div className="size-10 rounded border">
        <img src={previewSrc} className="size-full object-cover" />
      </div>
      <span className="text-xs">{src}</span>
    </div>
  );
}

/**
 * Renders a schema-aware field control adaptable to table and form contexts.
 *
 * @param val - Current value to display or edit.
 * @param attr - Schema definition controlling value rendering and validation.
 * @param record - Optional owning record for media previews.
 * @param opts - Field-specific choice options.
 * @param update - Persists an edited value.
 * @param table - Whether the field is rendered in a table cell.
 * @param editing - Whether the table cell is currently being edited.
 * @param editingChange - Notifies the cell when editing state changes.
 *
 * @returns Rendered field element or `null` when unsupported.
 */
export function Field({
  value: val,
  attribute: attr,
  record,
  options: opts = {},
  update,
  table,
  editing,
  editingChange,
}: FieldProps): JSX.Element | null {
  const editable = !!update;

  // TAGS
  if (attr.multiple || attr.dynamic) {
    const vals = (Array.isArray(val) ? val : val ? [val] : []).map(toStr).filter(Boolean);
    const items = attr.dynamic
      ? (opts[attr.name] ?? [])
      : (attr.options ?? []).map((o) => ({ label: res(o, attr), value: String(o) }));
    if (!editable) {
      const labs = vals.map(
        (v) => items.find((i) => i.value === v)?.label ?? attr.aliases?.[v] ?? v,
      );
      return !labs.length ? (
        <Empty table={table} />
      ) : table ? (
        <div className="flex gap-1 px-1">
          {labs.map((l) => (
            <Badge key={l} variant="secondary-default" className="h-4 text-[10px]">
              {l}
            </Badge>
          ))}
        </div>
      ) : (
        <span className="text-xs">{labs.join(', ')}</span>
      );
    }
    return (
      <Tags
        value={vals}
        options={items}
        onChange={(v) => update?.(v)}
        table={table}
        openOnMount={table && editing}
        editingChange={(o) => !o && editingChange?.(false)}
      />
    );
  }

  // SELECT
  if (attr.type === 'select') {
    const s = toStr(val);
    if (!editable)
      return (
        <span className={cn('text-xs', table && 'flex min-h-7 items-center px-1')}>
          {(attr.aliases?.[s] ?? s) || EMPTY}
        </span>
      );
    return (
      <Select
        onOpenChange={(o) => !o && editingChange?.(false)}
        onValueChange={(n) => {
          update?.(n);
          editingChange?.(false);
        }}
        value={s}
      >
        <SelectTrigger
          autoFocus={table && editing}
          className={cn('h-7 text-xs', table && 'border-0 bg-transparent px-1 shadow-none')}
        >
          <span className="min-w-0 flex-1 truncate text-left">
            {(attr.aliases?.[s] ?? s) || EMPTY}
          </span>
        </SelectTrigger>
        <SelectContent>
          {(attr.options ?? []).map((o) => (
            <SelectItem key={String(o)} value={String(o)}>
              {attr.aliases?.[String(o)] ?? o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  // DATE
  if (attr.type === 'date')
    return !editable ? (
      <span className="px-1 text-xs">
        {val ? format(toDate(val)!, table ? 'MMM d, yyyy' : 'PPP') : EMPTY}
      </span>
    ) : (
      <DateSelect
        value={val}
        onChange={(n) => update?.(n)}
        table={table}
        openOnMount={table && editing}
        editingChange={editingChange}
      />
    );

  // IMAGE
  if (attr.type === 'image')
    return !editable || table ? (
      <ImgPreview source={toStr(val)} record={record} table={table} />
    ) : (
      <div className="flex gap-2">
        <Input
          value={toStr(val)}
          onChange={(e) => update?.(e.target.value)}
          className="h-8 border-0 bg-transparent px-1 text-xs shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {Boolean(val) && !stimulusPreview(toStr(val)) && (
          <img src={mediaSrc(toStr(val))} className="size-8 rounded border object-cover" />
        )}
      </div>
    );

  // BOOLEAN
  if (attr.type === 'boolean') {
    const b = toBoolean(val);
    return !editable ? (
      <div className="px-2">
        {val === '' ? (
          <Empty />
        ) : (
          <span className="text-xs font-medium">
            {attr.aliases?.[String(b)] ?? (b ? 'Yes' : 'No')}
          </span>
        )}
      </div>
    ) : (
      <div className="flex items-center px-2">
        {val === '' && <Empty />}
        <Switch
          checked={b}
          onCheckedChange={(n) => {
            update?.(n);
            if (table) editingChange?.(false);
          }}
          className={cn(table && 'scale-75')}
        />
      </div>
    );
  }

  // REGULAR
  const t = toStr(val);
  if (!editable)
    return (
      <span className={cn('text-xs', table && 'flex min-h-7 items-center truncate px-1')}>
        {t || EMPTY}
      </span>
    );
  return (
    <Input
      className={cn(
        'h-8 text-xs',
        table &&
          'h-7 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0',
        !valid(val, attr.type) && 'border-red-500 bg-red-50',
      )}
      value={t}
      placeholder={EMPTY}
      type={attr.type}
      autoFocus={table && editing}
      onBlur={() => table && editingChange?.(false)}
      onChange={(e) => update?.(e.target.value)}
      onKeyDown={(e) => ['Enter', 'Escape'].includes(e.key) && editingChange?.(false)}
    />
  );
}

// hygiene-ignore single-use -- Keep the stateful tag picker as a component boundary inside Field.
/**
 * Displays a multi-select tag control with search support.
 *
 * @param val - Selected tag values.
 * @param opts - Available tag choices.
 * @param onChange - Persists the next selected values.
 * @param table - Whether the selector is rendered in a table cell.
 * @param openOnMount - Whether to open the selector when it mounts.
 * @param editingChange - Notifies the cell when editing state changes.
 *
 * @returns Popover-based tag selector.
 */
function Tags({
  value: val,
  options: opts,
  onChange,
  table,
  openOnMount,
  editingChange,
}: TagsProps & {
  openOnMount?: boolean | undefined;
  editingChange?: (o: boolean) => void;
}): JSX.Element {
  const [open, setOpen] = useState(openOnMount ?? false);

  useEffect(() => {
    if (openOnMount) setOpen(true);
  }, [openOnMount]);

  return (
    <Popover
      open={open}
      onOpenChange={(n) => {
        setOpen(n);
        editingChange?.(n);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          className={cn(
            'flex !h-6 w-full px-1 text-xs font-normal',
            table ? 'justify-start border-0 bg-transparent shadow-none' : 'border',
          )}
        >
          {val.length ? (
            val.map((v) => (
              <Badge key={v} variant="secondary-default" className="h-5 text-[10px]">
                {opts.find((i) => i.value === v)?.label ?? v}
              </Badge>
            ))
          ) : (
            <span className="text-primary-9">{EMPTY}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Cmd>
          <CmdInput placeholder="Search..." />
          <CmdList>
            <CmdEmpty>No results.</CmdEmpty>
            <CmdGroup>
              {opts.map((o) => (
                <CmdItem
                  key={o.value}
                  onSelect={() =>
                    onChange(
                      val.includes(o.value) ? val.filter((i) => i !== o.value) : [...val, o.value],
                    )
                  }
                >
                  <CheckIcon
                    className={cn(
                      'mr-2 size-3',
                      val.includes(o.value) ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  {o.label}
                </CmdItem>
              ))}
            </CmdGroup>
          </CmdList>
        </Cmd>
      </PopoverContent>
    </Popover>
  );
}
