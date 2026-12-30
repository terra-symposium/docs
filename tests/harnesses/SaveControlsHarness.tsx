/**
 * tests/harnesses/SaveControlsHarness.tsx
 * Exposes DataTable SaveControls recovery state for focused browser assertions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { map } from 'nanostores';
import { useStore } from '@nanostores/react';
import { useState } from 'react';

// COMPONENTS
import { Button } from '@terra-symposium/styling/ui';
import { SaveControls } from '../../src/components/datatable/features/save.js';

// TYPES
import type { JSX } from 'react';
import type { CacheRecord, DataRecord, DataTablePersistedUi, DataTableUiState, InterfaceCfg, InterfaceExportBundle } from '../../src/components/datatable/core/types.js';

const baselineInterface: InterfaceCfg = {
  sources: [
    {
      id: 'primary',
      name: 'Primary records',
      source: 'local',
      type: 'primary',
      mergeMode: 'upsert',
      recordCount: 2,
      status: 'active',
      mapping: { name: 'name' },
      defaults: {},
      overrides: {},
    },
  ],
  fields: [{ name: 'name', type: 'text' }],
  mergeKey: '_id',
  view: { groups: [] },
};
const baselineCache: CacheRecord = {
  primary: [{ _id: 'a', nested: { value: 'baseline cache' } }],
};
const baselineData: DataRecord[] = [{ _id: 'a', nested: { value: 'baseline draft' } }];
const baselineUi: DataTablePersistedUi = {
  filter: 'name:Alpha',
  columns: {
    order: ['name'],
    sizing: { name: 180 },
    visibility: { name: true },
  },
};
const payload: InterfaceExportBundle = {
  schema: [{ name: 'name', type: 'text' }],
  updates: [{ _id: 'a', name: 'Alpha' }],
  ui: baselineUi,
  interface: baselineInterface,
};

const interfaceStore = map<InterfaceCfg>({
  ...baselineInterface,
  sources: baselineInterface.sources.map((src) => ({
    ...src,
    name: 'Changed source',
    mapping: { name: 'display_name' },
  })),
});
const cacheStore = map<CacheRecord>({ primary: [{ _id: 'a', nested: { value: 'changed cache' } }] });

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Exposes DataTable SaveControls state transitions for browser recovery assertions.
 *
 * @return The SaveControls harness with baseline recovery and recorded export state.
 */
export default function SaveControlsHarness(): JSX.Element {
  // hygiene-ignore single-use -- Keep the interface-store hook unconditional at the component top level.
  const storedInterface = useStore(interfaceStore);
  // hygiene-ignore single-use -- Keep the cache-store hook unconditional at the component top level.
  const storedCache = useStore(cacheStore);
  const [draftData, setDraftData] = useState<DataRecord[]>(() => [{ _id: 'a', nested: { value: 'changed draft' } }]);
  const [hasLocalEdits, setHasLocalEdits] = useState(true);
  const [filter, setFilter] = useState('name:Changed');
  const [ui, setUi] = useState<DataTableUiState>({
    sort: [{ id: 'name', desc: true }],
    page: { pageIndex: 2, pageSize: 25 },
    collapsed: { team: true },
    columns: {
      order: ['score', 'name'],
      sizing: { name: 260, score: 120 },
      visibility: { name: true, score: false },
    },
  });
  const [loggedSnapshot, setLoggedSnapshot] = useState<unknown>(null);
  const [savedPayload, setSavedPayload] = useState<InterfaceExportBundle | null>(null);
  const [exportedPayload, setExportedPayload] = useState<InterfaceExportBundle | null>(null);
  const [onSaveAfterExport, setOnSaveAfterExport] = useState(false);
  const [zeroArgSaveCalled, setZeroArgSaveCalled] = useState(false);
  const [download, setDownload] = useState<{ samePayload: boolean; name: string } | null>(null);

  return (
    <main className="mx-auto min-h-svh max-w-3xl space-y-4 p-6">
      <h1>Save controls fixture</h1>
      <div data-testid="discard-controls">
        <SaveControls
          changed
          discardContext={{
            store: interfaceStore,
            cache: cacheStore,
            initialInterface: baselineInterface,
            initialCache: baselineCache,
            initialUi: baselineUi,
            baselineData,
            setDraftData,
            setHasLocalEdits,
            setFilter,
            setUi,
            logger: setLoggedSnapshot,
          }}
          saveContext={{
            payload,
            onSave: (bundle) => setSavedPayload(bundle),
          }}
        />
      </div>
      <output aria-label="Save state">
        {JSON.stringify({
          hasLocalEdits,
          draftData,
          filter,
          ui,
          interface: storedInterface,
          cache: storedCache,
        })}
      </output>
      <output aria-label="Discard log">{JSON.stringify(loggedSnapshot)}</output>
      <output aria-label="Saved payload">{JSON.stringify(savedPayload)}</output>
      <output aria-label="Exported payload">{JSON.stringify(exportedPayload)}</output>
      <output aria-label="Save after export called">{String(onSaveAfterExport)}</output>
      <output aria-label="Zero argument save called">{String(zeroArgSaveCalled)}</output>
      <output aria-label="Download request">{JSON.stringify(download)}</output>
      <output aria-label="Baseline snapshots">{JSON.stringify({ baselineInterface, baselineCache, baselineData })}</output>
      <Button
        type="button"
        onClick={() => {
          const curr = interfaceStore.get();
          curr.sources[0]!.mapping.name = 'mutated after discard';
          interfaceStore.set({ ...curr });
          const cached = cacheStore.get();
          (cached.primary as DataRecord[])[0]!.nested = { value: 'mutated after discard' };
          cacheStore.set({ ...cached });
          const draft = [...draftData];
          draft[0]!.nested = { value: 'mutated after discard' };
          setDraftData(draft);
        }}
      >
        Mutate restored snapshots
      </Button>
      <div data-testid="export-controls">
        <SaveControls
          changed
          saveContext={{
            payload,
            onExport: setExportedPayload,
            onSave: () => setOnSaveAfterExport(true),
          }}
        />
      </div>
      <div data-testid="zero-argument-controls">
        <SaveControls changed saveContext={{ payload, onSave: () => setZeroArgSaveCalled(true) }} />
      </div>
      <div data-testid="download-controls">
        <SaveControls
          changed
          saveContext={{
            payload,
            downloadBundle: (bundle, name) => setDownload({ samePayload: bundle === payload, name }),
          }}
        />
      </div>
    </main>
  );
}
