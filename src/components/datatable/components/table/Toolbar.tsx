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
  const { autosave, cache, changeContext, configReadOnly, configurable, createDraft, data, discardContext, fields, onAdd, onLoad, options, saveContext, store, } = toolbar;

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
      {configurable && (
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
              <DialogDescription>
                {configReadOnly
                  ? 'Review the table’s saved data interface.'
                  : "Configure the table's data interface."}
              </DialogDescription>
            </DialogHeader>
            {/* body */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {configReadOnly ? (
                <div className="min-h-0 flex-1 space-y-6 overflow-auto pr-2">
                  <section className="space-y-2">
                    <h3 className="font-semibold">Sources</h3>
                    <div className="divide-y divide-primary-6 rounded border border-primary-6">
                      {store.get().sources.map((source) => (
                        <div
                          key={source.id}
                          className="grid grid-cols-2 gap-2 px-3 py-2 text-sm md:grid-cols-4"
                        >
                          <span className="font-medium">{source.name}</span>
                          <span>
                            {source.source} · {source.type}
                          </span>
                          <span>{source.recordCount} records</span>
                          <span>
                            {source.mergeMode} by {source.mergeKey ?? store.get().mergeKey}
                          </span>
                          <span className="col-span-2 text-primary-9 md:col-span-4">
                            {Object.entries(source.mapping)
                              .map(([field, path]) => `${field} ← ${path}`)
                              .join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="font-semibold">Schema</h3>
                    <div className="divide-y divide-primary-6 rounded border border-primary-6">
                      {store.get().fields.map((field) => (
                        <div
                          key={field.name}
                          className="grid grid-cols-2 gap-2 px-3 py-2 text-sm md:grid-cols-3"
                        >
                          <span className="font-medium">{field.name}</span>
                          <span>{field.type}</span>
                          <span>{field.hidden ? 'Hidden' : 'Visible'}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="font-semibold">View</h3>
                    <div className="space-y-2 rounded border border-primary-6 p-3 text-sm">
                      <p>
                        Visible columns:{' '}
                        {store
                          .get()
                          .fields.filter((field) => !field.hidden)
                          .map((field) => field.name)
                          .concat(['users', 'permissions'])
                          .join(', ')}
                      </p>
                      {(store.get().view?.groups ?? []).map((group) => (
                        <div key={group.id}>
                          <span className="font-medium">{group.label}</span>
                          <span className="text-primary-9"> — {group.fields.join(', ')}</span>
                        </div>
                      ))}
                      {!store.get().view?.groups.length && (
                        <p>All configured fields are shown in the table.</p>
                      )}
                    </div>
                  </section>
                </div>
              ) : (
                <DataInterface store={store} cache={cache} {...(onLoad ? { onLoad } : {})} />
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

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
