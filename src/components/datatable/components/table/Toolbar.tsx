import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/table/Toolbar.tsx
 * Toolbar controls for the data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// components
import { AddSheet } from '../record/Record.js';
import { Button } from '@terra-symposium/styling/ui';
// data
import { DataInterface } from '../../editor/interface.js';
import { Filter } from '../../features/filter.js';
import SaveControls from '../../features/save.js';
// icons
// prettier-ignore
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, } from '@terra-symposium/styling/ui';
import { Schematics as SchematicsIcon } from '@carbon/icons-react';
// types
import type { DataTableToolbarProps } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the actions, filters, and config controls above the data table.
 *
 * @param props - Toolbar state and action handlers.
 * @returns Toolbar element.
 */
export function DataTableToolbar({ toolbar }: { toolbar: DataTableToolbarProps }): JSX.Element {
  // prettier-ignore
  const { autosave, cache, changeContext, createDraft, data, discardContext, fields, onAdd, onLoad, options, saveContext, store, } = toolbar;

  // RENDER
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* ADD RECORD */}
      {onAdd && (
        <div className="print:hidden">
          <AddSheet
            schema={fields}
            options={options}
            {...(createDraft ? { createDraft } : {})}
            onConfirm={onAdd}
          />
        </div>
      )}

      {/* FILTER */}
      <Filter
        data={data}
        schema={fields}
        className="mr-auto w-full min-w-[140px] max-w-sm border border-primary-6"
      />

      {/* DIALoG */}
      <Dialog>
        {/* TRIGGER */}
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            className="gap-2 text-primary-11 hover:text-primary-12 print:hidden"
          >
            <SchematicsIcon className="size-4" />
            <span className="hidden sm:inline">Config</span>
          </Button>
        </DialogTrigger>

        {/* DIALOG */}
        <DialogContent size="xl" className="flex h-[85vh] flex-col">
          {/* header */}
          <DialogHeader>
            <DialogTitle>Config</DialogTitle>
            <DialogDescription>Configure the table's data interface.</DialogDescription>
          </DialogHeader>
          {/* body */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <DataInterface store={store} cache={cache} {...(onLoad ? { onLoad } : {})} />
          </div>
        </DialogContent>
      </Dialog>

      {/* SAVE */}
      {!autosave && (
        <SaveControls
          changeContext={changeContext}
          discard={{ context: discardContext }}
          save={{ context: saveContext }}
        />
      )}
    </div>
  );
}
