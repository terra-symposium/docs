import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/field/Inputs.tsx
 * All input types and variants for data table cells.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { resolve, toBoolean, toDate, toStr, validate } from '../../core/utils.js';
import { cn } from '@terra-symposium/styling/ui';
import { format } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
// components
import { Badge } from '@terra-symposium/styling/ui';
import { Button } from '@terra-symposium/styling/ui';
import { Calendar } from '@terra-symposium/styling/ui';
// prettier-ignore
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, } from '@terra-symposium/styling/ui';
import { Dialog, DialogContent, DialogTrigger } from '@terra-symposium/styling/ui';
import { Input } from '@terra-symposium/styling/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@terra-symposium/styling/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@terra-symposium/styling/ui';
import { Switch } from '@terra-symposium/styling/ui';
// icons
import { Checkmark as CheckIcon } from '@carbon/icons-react';
import { ChevronLeft as ChevronLeftIcon } from '@carbon/icons-react';
import { ChevronRight as ChevronRightIcon } from '@carbon/icons-react';
// types
// prettier-ignore
import type { DataRecord, SchemaAttribute, TableCellState, TableMeta, TagsOption, } from '../../core/types.js';
import type { CellContext, Table as ReactTable } from '@tanstack/react-table';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/** Props consumed by the Field component. */
export interface FieldProps {
  value: unknown;
  attribute: SchemaAttribute;
  record?: DataRecord | undefined;
  options?: Record<string, TagsOption[]>;
  update?: ((value: unknown) => void) | undefined;
  table?: boolean | undefined;
  editing?: boolean;
  editingChange?: ((editing: boolean) => void) | undefined;
}

/** Props accepted by the {@link Tags} component. */
export interface TagsProps {
  value: string[];
  options: TagsOption[];
  onChange: (value: string[]) => void;
  table?: boolean | undefined;
}

/** Props accepted by the {@link DateSelect} component. */
export interface DateSelectProps {
  value: unknown;
  onChange: (value: string) => void;
  table?: boolean | undefined;
  clearable?: boolean;
  openOnMount?: boolean | undefined;
  editingChange?: ((editing: boolean) => void) | undefined;
}

/** Props accepted by the {@link ImagePreview} component. */
export interface ImagePreviewProps {
  source: string;
  record?: DataRecord | undefined;
  table?: boolean | undefined;
}

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

const EMPTY = '—';

const DATE_MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2026, month, 1).toLocaleString('default', { month: 'short' }),
);

const DATE_YEARS = Array.from({ length: 201 }, (_, index) => 1900 + index);
const TESTIMONIAL_PREVIEW = '/api/media/testimonial';
const STIMULUS_PREVIEW = '/api/media/stimulus?id=';

/** Resolve Website media routes from Studio without changing persisted source values. */
const mediaSource = (source: string): string => {
  if (!source.startsWith('/api/')) return source;
  return new URL(source, window.location.origin).href;
};

/** Returns the empty value used when clearing a field. */
const clearedValue = (attr: SchemaAttribute): unknown => (attr.multiple || attr.dynamic ? [] : '');

/** Returns `true` when the preview source is a testimonial image. */
const testimonialPreview = (source: string): boolean => source.includes(TESTIMONIAL_PREVIEW);

/** Returns `true` when the preview source is a stimulus video. */
const stimulusPreview = (source: string): boolean => source.includes(STIMULUS_PREVIEW);

/** Normalizes a date to the first day of its month. */
const monthDate = (val?: Date | null): Date =>
  new Date((val ?? new Date()).getFullYear(), (val ?? new Date()).getMonth(), 1);

/** Returns `true` when two cell references identify the same table cell. */
const matchesCell = (
  cell: TableCellState | null | undefined,
  rowId: string,
  columnId: string,
): boolean => cell?.rowId === rowId && cell?.columnId === columnId;

/** Returns `true` when a cell exists in the current multi-selection set. */
const hasSelectedCell = (
  cells: TableCellState[] | undefined,
  rowId: string,
  columnId: string,
): boolean => (cells ?? []).some((c) => c.rowId === rowId && c.columnId === columnId);

/** Displays the shared empty state for field values. */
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

/** Serialises a cell value for clipboard writes. */
function copyValue(value: unknown, attr: SchemaAttribute): string {
  if (attr.multiple || attr.dynamic)
    return (Array.isArray(value) ? value : value ? [value] : [])
      .map(toStr)
      .filter(Boolean)
      .join(', ');
  return value == null || value === ''
    ? ''
    : attr.type === 'boolean'
      ? String(toBoolean(value))
      : toStr(value);
}

/** Coerces pasted clipboard text into a schema-compatible value. */
function pasteValue(text: string, attr: SchemaAttribute): unknown {
  const next = text.trim();
  if (!next) return clearedValue(attr);
  if (attr.multiple || attr.dynamic)
    return next
      .split(/[\n,]/)
      .map((v) => v.trim())
      .filter(Boolean);
  if (attr.type === 'boolean') return ['true', '1', 'yes'].includes(next.toLowerCase());
  if (attr.type === 'number') return Number.isFinite(Number(next)) ? Number(next) : '';
  return next;
}

/** Returns the adjacent visible cell after applying the requested movement. */
function nextCell(
  table: ReactTable<DataRecord>,
  rowId: string,
  columnId: string,
  dr: number,
  dc: number,
): TableCellState | null {
  const rows = table.getRowModel().rows;
  const ids = table.getVisibleLeafColumns().map((column) => column.id);
  const r = rows.findIndex((entry) => entry.original._id === rowId);
  const c = ids.indexOf(columnId);
  if (r === -1 || c === -1) return null;
  const nr = rows[Math.max(0, Math.min(rows.length - 1, r + dr))];
  const nc = ids[Math.max(0, Math.min(ids.length - 1, c + dc))];
  return nr && nc ? { rowId: toStr(nr.original._id), columnId: nc } : null;
}

/** Returns all visible cells between two endpoints in the same column. */
function cellRange(
  table: ReactTable<DataRecord>,
  anchor: TableCellState,
  target: TableCellState,
): TableCellState[] {
  if (anchor.columnId !== target.columnId) return [];
  const rows = table.getRowModel().rows.map((entry) => toStr(entry.original._id));
  const s = rows.indexOf(anchor.rowId),
    e = rows.indexOf(target.rowId);
  return s === -1 || e === -1
    ? []
    : rows
        .slice(Math.min(s, e), Math.max(s, e) + 1)
        .map((rowId) => ({ rowId, columnId: anchor.columnId }));
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a schema-aware table cell.
 *
 * @param context - React Table cell context payload.
 * @returns Table cell element.
 */
export function Cell(context: CellContext<DataRecord, unknown>): JSX.Element {
  const { getValue, row, column, table } = context;
  const columnId = column.id,
    meta = table.options.meta as TableMeta,
    attr = column.columnDef.meta as SchemaAttribute;
  const rowId = toStr(row.original._id),
    cell = { rowId, columnId },
    cells = meta?.cells,
    cellRef = useRef<HTMLDivElement>(null);
  const selected = matchesCell(cells?.selected, rowId, columnId),
    multi = hasSelectedCell(cells?.list, rowId, columnId);
  const editing = matchesCell(cells?.editing, rowId, columnId),
    copied = matchesCell(cells?.copied, rowId, columnId);
  const region = multi ? (cells?.list ?? []).filter((entry) => entry.columnId === columnId) : [];
  const ids = table.getRowModel().rows.map((entry) => toStr(entry.original._id));
  const index = ids.indexOf(rowId);
  const top = multi && !region.some((entry) => entry.rowId === ids[index - 1]);
  const bottom = multi && !region.some((entry) => entry.rowId === ids[index + 1]);
  const write = meta?.update ? (val: unknown) => meta.update?.(rowId, columnId, val) : undefined;
  const focusCell = (): void => {
    const element = cellRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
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
    next:
      Partial<TableMeta['cells']> | ((current: TableMeta['cells']) => Partial<TableMeta['cells']>),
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
        if (e.shiftKey && cells?.anchor?.columnId === columnId)
          patch({ selected: cell, list: cellRange(table, cells.anchor, cell), copied: null });
        else if ((e.metaKey || e.ctrlKey) && !e.altKey) {
          const seed =
            cells?.anchor?.columnId === columnId
              ? (cells?.list.filter((en) => en.columnId === columnId) ?? [cells.anchor])
              : [cell];
          patch({
            anchor: cells?.anchor?.columnId === columnId ? cells.anchor : cell,
            list: hasSelectedCell(seed, rowId, columnId) ? seed : [...seed, cell],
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
          const t = nextCell(table, rowId, columnId, e.key === 'ArrowUp' ? -1 : 1, 0);
          if (t)
            patch((c) => ({
              anchor: c.anchor ?? cell,
              list: cellRange(table, c.anchor ?? cell, t),
              selected: t,
              copied: null,
            }));
        } else if (e.key === 'ArrowUp') focus(nextCell(table, rowId, columnId, -1, 0) ?? cell);
        else if (e.key === 'ArrowDown') focus(nextCell(table, rowId, columnId, 1, 0) ?? cell);
        else if (e.key === 'ArrowLeft') focus(nextCell(table, rowId, columnId, 0, -1) ?? cell);
        else if (e.key === 'ArrowRight') focus(nextCell(table, rowId, columnId, 0, 1) ?? cell);
        else if (e.key === 'Enter') startEdit();
        else if (['Backspace', 'Delete'].includes(e.key)) write(clearedValue(attr));
      }}
      onCopy={(e) => {
        e.preventDefault();
        e.clipboardData.setData('text/plain', copyValue(getValue(), attr));
        patch({ copied: cell });
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        (multi ? (cells?.list ?? [cell]) : [cell]).forEach((c) =>
          meta.update?.(c.rowId, c.columnId, pasteValue(text, attr)),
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
          value={getValue()}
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

/**
 * Displays the date picker used by date fields in table and form contexts.
 *
 * @param props - Date value, update handler, and presentation options.
 * @returns Popover-backed date picker.
 */
export function DateSelect({
  value,
  onChange,
  table,
  clearable = true,
  openOnMount,
  editingChange,
}: DateSelectProps): JSX.Element {
  const [open, setOpen] = useState(openOnMount ?? false);
  const navigating = useRef(false);
  const date = useMemo(() => toDate(value), [value]);
  const [month, setMonth] = useState(() => monthDate(date));
  const close = () => {
    setOpen(false);
    editingChange?.(false);
  };
  const shiftMonth = (delta: number): void => {
    navigating.current = true;
    setOpen(true);
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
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
              <SelectValue />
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
              <SelectValue />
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
          initialFocus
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

/**
 * Displays an image preview for table and form contexts.
 *
 * @param props - Image source and table context.
 * @returns Preview element or the shared empty state.
 */
export function ImagePreview({ source, record, table }: ImagePreviewProps): JSX.Element {
  const [ratio, setRatio] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const square = testimonialPreview(source);
  const stimulus = stimulusPreview(source);
  const previewSource = mediaSource(source);

  useEffect(() => {
    setRatio(null);
    setLoaded(false);
  }, [source]);

  if (!source) return <Empty table={table} />;
  if (stimulus)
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
                src={previewSource}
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
      <div className="flex items-center gap-2">
        <span className="rounded border border-primary-6 px-2 py-1 text-xs font-medium">
          Stimulus
        </span>
        <span className="truncate text-xs">{source}</span>
      </div>
    );
  return table ? (
    <Dialog>
      <DialogTrigger asChild>
        <img
          src={previewSource}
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
            style={{ aspectRatio: square ? 1 : (ratio ?? 16 / 9) }}
          >
            {!loaded && <div className="absolute inset-0 animate-pulse bg-primary-3/60" />}
            <img
              src={previewSource}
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
    <div className="flex items-center gap-2">
      <div className="size-10 rounded border">
        <img src={previewSource} className="size-full object-cover" />
      </div>
      <span className="text-xs">{source}</span>
    </div>
  );
}

/**
 * Renders a schema-aware field control adaptable to table and form contexts.
 *
 * @param props - Field configuration and data bindings.
 * @returns Rendered field element or `null` when unsupported.
 */
export function Field({
  value,
  attribute,
  record,
  options = {},
  update,
  table,
  editing,
  editingChange,
}: FieldProps): JSX.Element | null {
  const editable = !!update;

  // TAGS
  if (attribute.multiple || attribute.dynamic) {
    const vals = (Array.isArray(value) ? value : value ? [value] : []).map(toStr).filter(Boolean);
    const items = attribute.dynamic
      ? (options[attribute.name] ?? [])
      : (attribute.options ?? []).map((o) => ({ label: resolve(o, attribute), value: String(o) }));
    if (!editable) {
      const labs = vals.map(
        (v) => items.find((i) => i.value === v)?.label ?? attribute.aliases?.[v] ?? v,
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
  if (attribute.type === 'select') {
    const s = toStr(value);
    if (!editable)
      return (
        <span className={cn('text-xs', table && 'flex min-h-7 items-center px-1')}>
          {(attribute.aliases?.[s] ?? s) || EMPTY}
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
          className={cn('h-7 w-full text-xs', table && 'border-0 bg-transparent px-1 shadow-none')}
        >
          <span className="min-w-0 flex-1 truncate text-left">
            {(attribute.aliases?.[s] ?? s) || EMPTY}
          </span>
        </SelectTrigger>
        <SelectContent>
          {(attribute.options ?? []).map((o) => (
            <SelectItem key={String(o)} value={String(o)}>
              {attribute.aliases?.[String(o)] ?? o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  // DATE
  if (attribute.type === 'date')
    return !editable ? (
      <span className="px-1 text-xs">
        {value ? format(toDate(value)!, table ? 'MMM d, yyyy' : 'PPP') : EMPTY}
      </span>
    ) : (
      <DateSelect
        value={value}
        onChange={(n) => update?.(n)}
        table={table}
        openOnMount={table && editing}
        editingChange={editingChange}
      />
    );

  // IMAGE
  if (attribute.type === 'image')
    return !editable || table ? (
      <ImagePreview source={toStr(value)} record={record} table={table} />
    ) : (
      <div className="flex gap-2">
        <Input
          value={toStr(value)}
          onChange={(e) => update?.(e.target.value)}
          className="h-8 w-full border-0 bg-transparent px-1 text-xs shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {Boolean(value) && !stimulusPreview(toStr(value)) && (
          <img src={mediaSource(toStr(value))} className="size-8 rounded border object-cover" />
        )}
      </div>
    );

  // BOOLEAN
  if (attribute.type === 'boolean') {
    const b = toBoolean(value);
    return !editable ? (
      <div className="px-2">
        {value === '' ? (
          <Empty />
        ) : (
          <span className="text-xs font-medium">
            {attribute.aliases?.[String(b)] ?? (b ? 'Yes' : 'No')}
          </span>
        )}
      </div>
    ) : (
      <div className="flex items-center px-2">
        {value === '' && <Empty />}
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
  const t = toStr(value);
  if (!editable)
    return (
      <span className={cn('text-xs', table && 'flex min-h-7 items-center truncate px-1')}>
        {t || EMPTY}
      </span>
    );
  return (
    <Input
      className={cn(
        'h-8 w-full text-xs',
        table &&
          'h-7 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0',
        !validate(value, attribute.type) && 'border-red-500 bg-red-50',
      )}
      value={t}
      placeholder={EMPTY}
      type={attribute.type}
      autoFocus={table && editing}
      onBlur={() => table && editingChange?.(false)}
      onChange={(e) => update?.(e.target.value)}
      onKeyDown={(e) => ['Enter', 'Escape'].includes(e.key) && editingChange?.(false)}
    />
  );
}

/**
 * Displays a multi-select tag control with search support.
 *
 * @param props - Component configuration.
 * @returns Popover-based tag selector.
 */
export function Tags({
  value,
  options,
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
          {value.length ? (
            value.map((v) => (
              <Badge key={v} variant="secondary-default" className="h-5 text-[10px]">
                {options.find((i) => i.value === v)?.label ?? v}
              </Badge>
            ))
          ) : (
            <span className="text-primary-9">{EMPTY}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search..." />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  onSelect={() =>
                    onChange(
                      value.includes(o.value)
                        ? value.filter((i) => i !== o.value)
                        : [...value, o.value],
                    )
                  }
                >
                  <CheckIcon
                    className={cn(
                      'mr-2 size-3',
                      value.includes(o.value) ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  {o.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
