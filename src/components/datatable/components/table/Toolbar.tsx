/**
 * src/components/datatable/components/table/Toolbar.tsx
 * Actions, filters, save controls, and configuration entry point for the table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@terra-symposium/styling/ui';
import { AddSheet } from '../record/Record.js';
import { DataInterface } from '../../editor/interface.js';
import { Filter } from '../../features/filter.js';
import { SaveControls } from '../../features/save.js';
import { Schematics as SchematicsIcon } from '@carbon/icons-react';

// TYPES
import type { JSX } from 'react';
import type { DataTableToolbarProps } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the toolbar exported for the DataTable page composition.
/**
 * Renders the actions, filters, and config controls above the data table.
 *
 * @param toolbar - Data, configuration state, and action handlers for the table.
 *
 * @returns Toolbar element.
 */
// @terra-test-source docs.datatable.toolbar.component
export function DataTableToolbar({ toolbar }: { toolbar: DataTableToolbarProps }): JSX.Element {
  const {
    autosave,
    cache,
    changeContext: changeCtx,
    configReadOnly: cfgReadOnly,
    configurable,
    createDraft,
    data,
    discardContext: discardCtx,
    fields,
    onAdd,
    onLoad,
    options: opts,
    saveContext: saveCtx,
    store,
  } = toolbar;

  // RENDER
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* ADD RECORD */}
      {onAdd && (
        <div className="print:hidden">
          <AddSheet
            schema={fields}
            options={opts}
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

      {/* DIALOG */}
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
            {/* HEADER */}
            <DialogHeader>
              <DialogTitle>Config</DialogTitle>
              <DialogDescription>
                {cfgReadOnly
                  ? 'Review the table’s saved data interface.'
                  : "Configure the table's data interface."}
              </DialogDescription>
            </DialogHeader>
            {/* BODY */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {cfgReadOnly ? (
                <div className="min-h-0 flex-1 space-y-6 overflow-auto pr-2">
                  <section className="space-y-2">
                    <h3 className="font-semibold">Sources</h3>
                    {/* prettier-ignore */}
                    <div className="divide-y divide-primary-6 rounded border border-primary-6">
                      {store.get().sources.map(
                        // @terra-test-source docs.datatable.toolbar.sources
                        (s) => (
                        <div
                          key={s.id}
                          className="grid grid-cols-2 gap-2 px-3 py-2 text-sm md:grid-cols-4"
                        >
                          <span className="font-medium">{s.name}</span>
                          <span>{s.source} · {s.type}</span>
                          <span>{s.recordCount} records</span>
                          <span>{s.mergeMode} by {s.mergeKey ?? store.get().mergeKey}</span>
                          <span className="col-span-2 text-primary-9 md:col-span-4">
                            {Object.entries(s.mapping)
                              .map(
                                // @terra-test-source docs.datatable.toolbar.mapping
                                ([f, p]) => `${f} ← ${p}`,
                              )
                              .join(' · ')}
                          </span>
                        </div>
                        ),
                      )}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="font-semibold">Schema</h3>
                    <div className="divide-y divide-primary-6 rounded border border-primary-6">
                      {store.get().fields.map(
                        // @terra-test-source docs.datatable.toolbar.schema
                        (f) => (
                          <div
                            key={f.name}
                            className="grid grid-cols-2 gap-2 px-3 py-2 text-sm md:grid-cols-3"
                          >
                            <span className="font-medium">{f.name}</span>
                            <span>{f.type}</span>
                            <span>{f.hidden ? 'Hidden' : 'Visible'}</span>
                          </div>
                        ),
                      )}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="font-semibold">View</h3>
                    <div className="space-y-2 rounded border border-primary-6 p-3 text-sm">
                      <p>
                        Visible columns:{' '}
                        {store
                          .get()
                          .fields.filter(
                            // @terra-test-source docs.datatable.toolbar.visible-fields
                            (f) => !f.hidden,
                          )
                          .map(
                            // @terra-test-source docs.datatable.toolbar.visible-field-names
                            (f) => f.name,
                          )
                          .concat(['users', 'permissions'])
                          .join(', ')}
                      </p>
                      {(store.get().view?.groups ?? []).map(
                        // @terra-test-source docs.datatable.toolbar.groups
                        (g) => (
                          <div key={g.id}>
                            <span className="font-medium">{g.label}</span>
                            <span className="text-primary-9"> — {g.fields.join(', ')}</span>
                          </div>
                        ),
                      )}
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
          changeContext={changeCtx}
          discard={{ context: discardCtx }}
          save={{ context: saveCtx }}
        />
      )}
    </div>
  );
}
