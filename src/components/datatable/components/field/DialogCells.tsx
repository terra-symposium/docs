/**
 * src/components/datatable/components/field/DialogCells.tsx
 * Generic dialog cells and toggle lists used by data-table editors.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useState } from 'react';

// COMPONENTS
import { Button, Dialog, DialogContent, Label, Switch } from '@terra-symposium/styling/ui';

// TYPES
import type { JSX, ReactNode } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Values supplied to the render callback inside a dialog cell.
 */
export type DataTableDialogCellRenderProps<T> = { data: T; setOpen: (val: boolean) => void };

/**
 * Configuration for a button cell whose content is rendered in a dialog.
 */
export type DataTableDialogCellProps<T> = {
  data: T;
  label: ReactNode;
  children: (val: DataTableDialogCellRenderProps<T>) => ReactNode;
};

// hygiene-ignore single-use -- Keep the toggle-list props contract named for its generic renderer.
/**
 * Item accessors and update callback for a dialog toggle list.
 */
type DataTableToggleListProps<T> = {
  items: T[];
  getKey: (item: T) => string;
  getLabel: (item: T) => ReactNode;
  getChecked: (item: T) => boolean;
  getDisabled?: (item: T) => boolean;
  onToggle: (item: T, checked: boolean) => void;
};

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a standard data-table button cell that opens a dialog.
 *
 * @param data - Value passed to the dialog content callback.
 * @param label - Content shown in the button cell.
 * @param children - Renderer for the dialog body.
 *
 * @returns A ghost button and its dialog.
 */
// @terra-test-source docs.datatable.dialog-cell
export function DataTableDialogCell<T>({
  data,
  label,
  children,
}: DataTableDialogCellProps<T>): JSX.Element {
  const [open, setOpen] = useState(false);
  // @terra-test-source docs.datatable.dialog-cell.open
  const openDialog = (): void => setOpen(true);
  return (
    <>
      <Button
        variant="ghost"
        className="size-full rounded-none p-0 font-normal"
        onClick={openDialog}
      >
        {label}
      </Button>
      {/* keep dialog state local so column definitions only describe content. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>{children({ data, setOpen })}</DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Renders a labeled switch list for dialog-based table editors.
 *
 * @param items - Values to display as switch rows.
 * @param getKey - Returns a stable key for each row.
 * @param getLabel - Returns the visible label for each row.
 * @param getChecked - Returns the current checked state.
 * @param getDisabled - Optionally returns whether a row is disabled.
 * @param onToggle - Persists the new checked state for an item.
 *
 * @returns A vertical list of switch rows.
 */
// @terra-test-source docs.datatable.toggle-list
export function DataTableToggleList<T>({
  items,
  getKey,
  getLabel,
  getChecked,
  getDisabled,
  onToggle,
}: DataTableToggleListProps<T>): JSX.Element {
  return (
    <div className="space-y-4">
      {items.map(
        // @terra-test-source docs.datatable.toggle-list.rows
        (i): JSX.Element => (
          <div key={getKey(i)} className="flex items-center justify-between gap-4">
            <Label>{getLabel(i)}</Label>
            <Switch
              checked={getChecked(i)}
              disabled={getDisabled?.(i) ?? false}
              onCheckedChange={
                // @terra-test-source docs.datatable.toggle-list.change
                (checked: boolean): void => onToggle(i, checked)
              }
            />
          </div>
        ),
      )}
    </div>
  );
}
