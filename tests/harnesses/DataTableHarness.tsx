/**
 * tests/harnesses/DataTableHarness.tsx
 * Mounts the public DataTable package export with deterministic local records.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { Button } from '@terra-symposium/styling/ui';
import {
  DataTable,
  DataTableDialogCell,
  DataTableToggleList,
} from '@terra-symposium/docs/datatable';
import type { DataRecord, SchemaAttr } from '@terra-symposium/docs/datatable';

// REACT
import { useState, type JSX } from 'react';

// INTERNAL
import { AddSheet } from '../../src/components/datatable/components/record/Record.js';

const records: DataRecord[] = [
  { _id: 'a', name: 'Zebra', group: 'same' },
  { _id: 'b', name: 'Alpha', group: 'same' },
];
const schema: SchemaAttr[] = [
  { name: 'name', type: 'text' },
  { name: 'group', type: 'text', hidden: true },
];
const interfaceSchema: SchemaAttr[] = [
  { name: 'name', type: 'text' },
  { name: 'group', type: 'text', hidden: true },
];

/** Provides public DataTable surfaces with deterministic records for browser tests. */
export default function DataTableHarness(): JSX.Element {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const data = params?.has('pagination')
    ? Array.from({ length: 201 }, (_, index) => ({
        _id: `page-${index}`,
        name: `Record ${String(index).padStart(3, '0')}`,
        group: 'pagination',
      }))
    : records;
  const [savedPayload, setSavedPayload] = useState('not-saved');
  const [togglePayload, setTogglePayload] = useState('not-toggled');
  const [addedPayload, setAddedPayload] = useState('not-added');

  return (
    <main className="theme-scope mx-auto min-h-svh max-w-5xl p-6">
      <h1 className="mb-4 text-xl font-semibold">DataTable fixture</h1>
      <section aria-label="Add record fixture" className="mb-6">
        <AddSheet
          schema={[
            { name: 'name', type: 'text' },
            { name: 'enabled', type: 'boolean' },
            { name: 'metadata.tag', type: 'text' },
            { name: 'internal', type: 'text', hidden: true },
          ]}
          options={{}}
          createDraft={() => ({ _id: 'fixture-record', source: 'fixture' })}
          onConfirm={(record) => setAddedPayload(JSON.stringify(record))}
        />
        <pre aria-label="Added payload">{addedPayload}</pre>
      </section>
      <DataTable
        data={data}
        schema={schema}
        configReadOnly
        onSave={(bundle) => setSavedPayload(JSON.stringify(bundle))}
        config={{
          interface: {
            mergeKey: 'group',
            sources: [
              {
                id: 'source-a',
                name: 'Primary records',
                source: 'remote',
                type: 'primary',
                mergeMode: 'upsert',
                recordCount: 2,
                status: 'active',
                mapping: { name: 'display_name', group: 'team' },
                defaults: {},
                overrides: {},
              },
            ],
            fields: interfaceSchema,
            view: {
              groups: [
                {
                  id: 'main',
                  label: 'Main fields',
                  fields: ['name'],
                },
              ],
            },
          },
          original: data,
        }}
      />
      <pre aria-label="Save payload">{savedPayload}</pre>
      <section aria-label="Toggle list fixture" className="mt-6">
        <DataTableToggleList
          items={[
            { id: 'locked', label: 'Locked item', checked: false, disabled: true },
            { id: 'editable', label: 'Editable item', checked: false, disabled: false },
            { id: 'default-enabled', label: 'Default-enabled item', checked: false },
          ]}
          getKey={(item) => item.id}
          getLabel={(item) => item.label}
          getChecked={(item) => item.checked}
          getDisabled={(item) => item.disabled ?? false}
          onToggle={(item, checked) => setTogglePayload(JSON.stringify({ item, checked }))}
        />
        <pre aria-label="Toggle payload">{togglePayload}</pre>
      </section>
      <section aria-label="Dialog cell fixture" className="mt-6">
        <DataTableDialogCell data="Ada Lovelace" label="Open editor">
          {({ data, setOpen }) => (
            <div>
              <p>Editor value: {data}</p>
              <Button type="button" onClick={() => setOpen(false)}>
                Save and close
              </Button>
            </div>
          )}
        </DataTableDialogCell>
      </section>
    </main>
  );
}
