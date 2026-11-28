import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/field/DialogCells.tsx
 * Shared dialog-triggered table cells and switch lists.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { useState } from 'react';
// components
import { Button } from '@terra-symposium/styling/ui';
import { Dialog, DialogContent } from '@terra-symposium/styling/ui';
import { Label } from '@terra-symposium/styling/ui';
import { Switch } from '@terra-symposium/styling/ui';
// types
import type { ReactNode } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

export type DataTableDialogCellRenderProps<T> = {
  data: T;
  setOpen: (value: boolean) => void;
};

export type DataTableDialogCellProps<T> = {
  data: T;
  label: ReactNode;
  children: (value: DataTableDialogCellRenderProps<T>) => ReactNode;
};

export type DataTableToggleListProps<T> = {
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
 * @param props - Trigger label, dialog data, and render callback.
 * @returns A ghost button and its dialog.
 */
export function DataTableDialogCell<T>({
  data,
  label,
  children,
}: DataTableDialogCellProps<T>): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        className="size-full rounded-none p-0 font-normal"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>

      {/* keep dialog ownership local so column definitions only describe content */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>{children({ data, setOpen })}</DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Renders a labeled switch list for dialog-based table editors.
 *
 * @param props - Item readers and toggle callback.
 * @returns A vertical list of switch rows.
 */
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
      {items.map((item): JSX.Element => (
        <div key={getKey(item)} className="flex items-center justify-between gap-4">
          <Label>{getLabel(item)}</Label>
          <Switch
            checked={getChecked(item)}
            disabled={getDisabled?.(item) ?? false}
            onCheckedChange={(checked: boolean): void => onToggle(item, checked)}
          />
        </div>
      ))}
    </div>
  );
}
