import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/features/save.tsx
 * Renders save and discard actions for data modifications.
 */

/* eslint-disable react-refresh/only-export-components */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { deepClone, download, toTrimmedString } from '../core/utils.js';
import { Button } from '@terra-symposium/styling/ui';
import { cn } from '@terra-symposium/styling/ui';
import { useMemo } from 'react';
// icons
import { Save as SaveIcon } from '@carbon/icons-react';
// types
// prettier-ignore
import type { DataRecord, DataTablePersistedUi, InterfaceConfig, InterfaceExportBundle, DiscardActionContext, SaveActionContext, ChangeDetectionContext, SaveControlsProps } from '../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

type ComparableInterfaceConfig = Omit<InterfaceConfig, 'sources'> & {
  sources: Array<Omit<InterfaceConfig['sources'][number], 'recordCount'>>;
};

/*//////////////////////////////////////////////////
FUNCTIONS
//////////////////////////////////////////////////*/

// MUTATION NORMALISATION HELPERS
/**
 * Builds a mask of record identifiers to the set of fields they mutated.
 *
 * @param mutations - Candidate mutation rows to analyse.
 * @returns Map keyed by record identifier with the mutated field names.
 */
function createFieldMask(mutations: DataRecord[]): Map<string, Set<string>> {
  return mutations.reduce<Map<string, Set<string>>>((mask, mutation) => {
    const id = toTrimmedString(mutation._id);
    // skip rows without identifiers because they cannot be compared against the baseline
    if (!id) return mask;
    const fields = mask.get(id) ?? new Set<string>();
    Object.keys(mutation)
      .filter((property) => property !== '_id')
      .forEach((property) => fields.add(property));
    if (!mask.has(id)) mask.set(id, fields);
    return mask;
  }, new Map<string, Set<string>>());
}

/**
 * Produces a deterministic signature for a mutation record.
 *
 * @param record - Mutation payload to serialise.
 * @returns Stable JSON signature excluding identifier metadata.
 */
function createSignature(record: DataRecord): string {
  return JSON.stringify(
    Object.entries(record)
      .filter(([property]) => property !== '_id')
      .sort(([first], [second]) => first.localeCompare(second)),
  );
}

/**
 * Normalises mutation arrays into stable, sortable structures for comparison.
 *
 * @param mutations - Raw mutations emitted by the table.
 * @param key - Merge key used to exclude from comparison.
 * @param mask - Field mask restricting comparison to mutated paths.
 * @returns Sorted mutation list suitable for deep comparison.
 */
function normalizeMutations(
  mutations: DataRecord[],
  key: string,
  mask?: Map<string, Set<string>>,
): DataRecord[] {
  const named = new Map<string, DataRecord>();
  const rest: DataRecord[] = [];
  mutations.forEach((mutation) => {
    const id = toTrimmedString(mutation._id);
    const allowed = id && mask ? mask.get(id) : undefined;
    const entries = Object.entries(mutation)
      .filter(([property, value]) => {
        if (property === '_id' || property === key || value === undefined) return false;
        if (allowed && !allowed.has(property)) return false;
        return true;
      })
      .sort(([first], [second]) => first.localeCompare(second));
    if (!entries.length) return;
    if (!id) {
      rest.push(Object.fromEntries(entries) as DataRecord);
      return;
    }
    const merged =
      named.get(id) ??
      ({
        _id: mutation._id,
      } as DataRecord);
    entries.forEach(([property, value]) => {
      merged[property] = value;
    });
    named.set(id, merged);
  });

  return [...named.values(), ...rest].sort((first, second) => {
    const idDiff = toTrimmedString(first._id).localeCompare(
      toTrimmedString(second._id),
      undefined,
      {
        numeric: true,
        sensitivity: 'base',
      },
    );
    return idDiff !== 0 ? idDiff : createSignature(first).localeCompare(createSignature(second));
  });
}

/**
 * Normalises interface configuration for structural comparisons.
 *
 * @param config - Interface configuration to sanitise.
 * @returns Interface snapshot stripped of transient source data.
 */
function toComparableInterface(config: InterfaceConfig): ComparableInterfaceConfig {
  return {
    ...config,
    sources: config.sources.map((source) => {
      const { recordCount, ...rest } = source;
      void recordCount;
      // drop record count so transient source tallies do not affect equality checks
      return rest;
    }),
  };
}

/**
 * Produces a deterministic serialisable UI snapshot for equality checks.
 *
 * @param ui - Persisted table UI settings.
 * @returns Stable UI payload with sorted object keys.
 */
function normalizeUi(ui: DataTablePersistedUi): DataTablePersistedUi {
  return {
    filter: ui.filter,
    columns: {
      order: [...ui.columns.order],
      sizing: Object.fromEntries(
        Object.entries(ui.columns.sizing).sort(([first], [second]) => first.localeCompare(second)),
      ),
      visibility: Object.fromEntries(
        Object.entries(ui.columns.visibility).sort(([first], [second]) =>
          first.localeCompare(second),
        ),
      ),
    },
  };
}

// BASELINE SNAPSHOT HELPERS
/**
 * Creates the serialised baseline payload used to detect changes.
 *
 * @param context - Change detection context containing the export bundle.
 * @param key - Merge key excluded from mutation equality checks.
 * @returns The baseline serialisation and mutation field mask.
 */
function createBaselineSnapshot(
  context: ChangeDetectionContext,
  key: string,
): {
  mask: Map<string, Set<string>>;
  payload: string;
} {
  const baselineMutations = normalizeMutations(context.payload.updates, key);
  // mask ensures comparisons only evaluate fields mutated while editing
  return {
    mask: createFieldMask(baselineMutations),
    payload: JSON.stringify({
      interface: toComparableInterface(context.payload.interface),
      mutations: baselineMutations,
      ui: normalizeUi(context.payload.ui),
    }),
  };
}

// ACTION EXECUTION HELPERS
/**
 * Creates a discard execution closure that resets the table state.
 *
 * @param context - Helpers and snapshots required to restore the interface state.
 * @returns Discard closure bound to the provided context.
 */
function createDiscard(context: DiscardActionContext): () => void {
  return (): void => {
    const snapshot = {
      currentStore: context.store.get(),
      initialStore: context.initialInterface,
      currentCache: context.cache.get(),
      initialCache: context.initialCache,
    };
    if (context.logger) context.logger(snapshot);
    context.setHasLocalEdits(false);
    context.setDraftData(deepClone(context.baselineData));
    context.setFilter(context.initialUi.filter);
    context.setUi((previous) => ({
      ...previous,
      columns: deepClone(context.initialUi.columns),
    }));
    context.store.set(deepClone(context.initialInterface));
    context.cache.set(deepClone(context.initialCache));
  };
}

/**
 * Creates a save execution closure routing export requests.
 *
 * @param context - Save callbacks and metadata for the current table state.
 * @returns Save closure bound to the provided context.
 */
function createSave(context: SaveActionContext): () => void {
  return (): void => {
    if (context.onExport) {
      context.onExport(context.payload);
      return;
    }
    if (context.onSave) {
      runSave(context.onSave, context.payload);
      return;
    }
    // fall back to a local download when no external handlers are registered
    (context.downloadBundle ?? download)(context.payload, context.exportName ?? '_data.json');
  };
}

/**
 * Invokes a save handler that may accept either zero or one payload argument.
 *
 * @param save - Save handler from the table configuration.
 * @param payload - Export bundle to forward when the handler expects it.
 */
function runSave(
  save: NonNullable<SaveActionContext['onSave']>,
  payload: InterfaceExportBundle,
): void {
  if (save.length > 0) (save as (bundle: InterfaceExportBundle) => void)(payload);
  else (save as () => void)();
}

/**
 * Resolves whether the current table state differs from the comparison snapshot.
 *
 * @param props - Optional explicit flag or structured comparison inputs.
 * @returns True when exportable changes are present.
 */
export function hasChanges({
  changed,
  changeContext,
}: {
  changed?: boolean | undefined;
  changeContext?: ChangeDetectionContext | undefined;
}): boolean {
  if (typeof changed === 'boolean') return changed;
  if (!changeContext) return false;
  const baseline = changeContext.compareInterface ?? changeContext.view;
  const mergeKey = baseline.mergeKey ?? '';
  const base = createBaselineSnapshot(changeContext, mergeKey);
  const next = JSON.stringify({
    interface: toComparableInterface(baseline),
    mutations: normalizeMutations(changeContext.compareMutations ?? [], mergeKey, base.mask),
    ui: normalizeUi(changeContext.compareUi ?? changeContext.payload.ui),
  });
  return base.payload !== next;
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the save/discard controls used in the data table toolbar.
 *
 * @param props - Component configuration.
 * @returns Button group when changes exist, otherwise null.
 */
export function SaveControls({
  changed,
  changeContext,
  save = {},
  discard = {},
  onDiscard,
  onSave,
  discardContext,
  saveContext,
  saveDisabled = false,
  discardDisabled = false,
  className,
  ...rest
}: SaveControlsProps): JSX.Element | null {
  const modified = useMemo(
    (): boolean => hasChanges({ changed, changeContext }),
    [changed, changeContext],
  );

  if (!modified) return null;

  const discardActionContext = discard.context ?? discardContext;
  const executeDiscard =
    discard.onClick ??
    onDiscard ??
    (discardActionContext ? createDiscard(discardActionContext) : undefined);

  const saveActionContext = save.context ?? saveContext;
  const executeSave =
    save.onClick ?? onSave ?? (saveActionContext ? createSave(saveActionContext) : undefined);

  return (
    <div className={cn('flex items-center gap-2 print:hidden', className)} {...rest}>
      <Button
        variant="tonal"
        onClick={executeDiscard}
        disabled={(discard.disabled ?? discardDisabled) || !executeDiscard}
      >
        Discard
      </Button>
      <Button onClick={executeSave} disabled={(save.disabled ?? saveDisabled) || !executeSave}>
        <SaveIcon className="size-4" />
        <span>Save</span>
      </Button>
    </div>
  );
}

export default SaveControls;
