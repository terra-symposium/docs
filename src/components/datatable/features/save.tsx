/**
 * src/components/datatable/features/save.tsx
 * Renders save and discard actions for data modifications.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { deepClone, download, toTrimmedString } from '../core/utils.js';
import { useMemo } from 'react';
import { cn } from '@terra-symposium/styling/ui';

// COMPONENTS
import { Button } from '@terra-symposium/styling/ui';
import { Save as SaveIcon } from '@carbon/icons-react';

// TYPES
import type { JSX } from 'react';
import type { ChangeDetectionCtx, DataRecord, DataTablePersistedUi, DiscardActionCtx, InterfaceCfg, InterfaceExportBundle, SaveActionCtx, SaveControlsProps } from '../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the comparison shape named to document which volatile fields are excluded.
/**
 * Interface snapshot that excludes volatile source record counts.
 */
type ComparableInterfaceCfg = Omit<InterfaceCfg, 'sources'> & {
  sources: Array<Omit<InterfaceCfg['sources'][number], 'recordCount'>>;
};

/*//////////////////////////////////////////////////
FUNCTIONS
//////////////////////////////////////////////////*/

// MUTATION NORMALISATION
// hygiene-ignore single-use -- Keep field-mask construction named because save and discard compare mutation scopes.
/**
 * Builds a mask of record identifiers to the set of fields they mutated.
 *
 * @param mutations - Candidate mutation rows to analyse.
 *
 * @returns Map keyed by record identifier with the mutated field names.
 */
// @terra-test-source docs.datatable.save.create-field-mask
function createFieldMask(mutations: DataRecord[]): Map<string, Set<string>> {
  return mutations.reduce<Map<string, Set<string>>>(
    // @terra-test-source docs.datatable.save.create-field-mask.reduce
    (m, u) => {
      const id = toTrimmedString(u._id);

      // Skip rows without identifiers because they cannot be matched to the baseline.
      if (!id) return m;

      const fields = m.get(id) ?? new Set<string>();
      Object.keys(u)
        .filter(
          // @terra-test-source docs.datatable.save.create-field-mask.filter
          (p) => p !== '_id',
        )
        .forEach(
          // @terra-test-source docs.datatable.save.create-field-mask.for-each
          (p) => fields.add(p),
        );
      if (!m.has(id)) m.set(id, fields);
      return m;
    },
    new Map<string, Set<string>>(),
  );
}

/**
 * Produces a deterministic signature for a mutation record.
 *
 * @param record - Mutation payload to serialise.
 *
 * @returns Stable JSON signature excluding identifier metadata.
 */
// @terra-test-source docs.datatable.save.create-signature
function createSignature(record: DataRecord): string {
  return JSON.stringify(
    Object.entries(record)
      .filter(
        // @terra-test-source docs.datatable.save.create-signature.filter
        ([p]) => p !== '_id',
      )
      .sort(
        // @terra-test-source docs.datatable.save.create-signature.sort
        ([f], [s]) => f.localeCompare(s),
      ),
  );
}

/**
 * Normalises mutation arrays into stable, sortable structures for comparison.
 *
 * @param mutations - Raw mutations emitted by the table.
 * @param key - Merge key used to exclude from comparison.
 * @param mask - Field mask restricting comparison to mutated paths.
 *
 * @returns Sorted mutation list suitable for deep comparison.
 */
// @terra-test-source docs.datatable.save.normalize-mutations
function normMutations(mutations: DataRecord[], key: string, mask?: Map<string, Set<string>>): DataRecord[] {
  const named = new Map<string, DataRecord>();
  const rest: DataRecord[] = [];
  mutations.forEach(
    // @terra-test-source docs.datatable.save.normalize-mutations.for-each
    (m) => {
      const id = toTrimmedString(m._id);
      const allowed = id && mask ? mask.get(id) : undefined;
      const entries = Object.entries(m)
        .filter(
          // @terra-test-source docs.datatable.save.normalize-mutations.filter
          ([p, v]) => {
            if (p === '_id' || p === key || v === undefined) return false;
            if (allowed && !allowed.has(p)) return false;
            return true;
          },
        )
        .sort(
          // @terra-test-source docs.datatable.save.normalize-mutations.sort-entries
          ([f], [s]) => f.localeCompare(s),
        );
      if (!entries.length) return;
      if (!id) {
        rest.push(Object.fromEntries(entries) as DataRecord);
        return;
      }
      const merged = named.get(id) ?? ({ _id: m._id } as DataRecord);
      entries.forEach(
        // @terra-test-source docs.datatable.save.normalize-mutations.merge-fields
        ([p, v]) => {
          merged[p] = v;
        },
      );
      named.set(id, merged);
    },
  );

  return [...named.values(), ...rest].sort(
    // @terra-test-source docs.datatable.save.normalize-mutations.sort-records
    (f, s) => {
      const idDiff = toTrimmedString(f._id).localeCompare(toTrimmedString(s._id), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return idDiff !== 0 ? idDiff : createSignature(f).localeCompare(createSignature(s));
    },
  );
}

/**
 * Normalises interface configuration for structural comparisons.
 *
 * @param cfg - Interface configuration to sanitise.
 *
 * @returns Interface snapshot stripped of transient source data.
 */
// @terra-test-source docs.datatable.save.comparable-interface
function toComparableInterface(cfg: InterfaceCfg): ComparableInterfaceCfg {
  return {
    ...cfg,
    sources: cfg.sources.map(
      // @terra-test-source docs.datatable.save.comparable-interface.source-map
      (s) => {
        const { recordCount, ...rest } = s;
        void recordCount;

        // Exclude transient source tallies from structural equality checks.
        return rest;
      },
    ),
  };
}

/**
 * Produces a deterministic serialisable UI snapshot for equality checks.
 *
 * @param ui - Persisted table UI settings.
 *
 * @returns Stable UI payload with sorted object keys.
 */
// @terra-test-source docs.datatable.save.normalize-ui
function normUi(ui: DataTablePersistedUi): DataTablePersistedUi {
  return {
    filter: ui.filter,
    columns: {
      order: [...ui.columns.order],
      sizing: Object.fromEntries(
        Object.entries(ui.columns.sizing).sort(
          // @terra-test-source docs.datatable.save.normalize-ui.sizing-compare
          ([a], [b]) => a.localeCompare(b),
        ),
      ),
      visibility: Object.fromEntries(
        Object.entries(ui.columns.visibility).sort(
          // @terra-test-source docs.datatable.save.normalize-ui.visibility-compare
          ([a], [b]) => a.localeCompare(b),
        ),
      ),
    },
  };
}

// BASELINE SNAPSHOT
// hygiene-ignore single-use -- Keep baseline serialization as a named change-detection boundary.
/**
 * Creates the serialised baseline payload used to detect changes.
 *
 * @param ctx - Change detection context containing the export bundle.
 * @param key - Merge key excluded from mutation equality checks.
 *
 * @returns The baseline serialisation and mutation field mask.
 */
// @terra-test-source docs.datatable.save.baseline-snapshot
function createBaselineSnapshot(ctx: ChangeDetectionCtx, key: string): { mask: Map<string, Set<string>>; payload: string } {
  const baselineMutations = normMutations(ctx.payload.updates, key);
  // Limit comparisons to fields that changed during this editing session.

  return {
    mask: createFieldMask(baselineMutations),
    payload: JSON.stringify({
      interface: toComparableInterface(ctx.payload.interface),
      mutations: baselineMutations,
      ui: normUi(ctx.payload.ui),
    }),
  };
}

// SAVE AND DISCARD ACTIONS
// hygiene-ignore single-use -- Keep discard closure construction separate from its later toolbar invocation.
/**
 * Creates a discard execution closure that resets the table state.
 *
 * @param ctx - Helpers and snapshots required to restore the interface state.
 *
 * @returns Discard closure bound to the provided context.
 */
// @terra-test-source docs.datatable.save.create-discard
function createDiscard(ctx: DiscardActionCtx): () => void {
  return (
    // @terra-test-source docs.datatable.save.create-discard.execute
    (): void => {
      // hygiene-ignore single-use -- Keep the logged pre-discard state grouped as one diagnostic snapshot.
      const snapshot = {
        currentStore: ctx.store.get(),
        initialStore: ctx.initialInterface,
        currentCache: ctx.cache.get(),
        initialCache: ctx.initialCache,
      };
      if (ctx.logger) ctx.logger(snapshot);
      ctx.setHasLocalEdits(false);
      ctx.setDraftData(deepClone(ctx.baselineData));
      ctx.setFilter(ctx.initialUi.filter);
      ctx.setUi(
        // @terra-test-source docs.datatable.save.create-discard.preserve-ui
        (prev) => ({ ...prev, columns: deepClone(ctx.initialUi.columns) }),
      );
      ctx.store.set(deepClone(ctx.initialInterface));
      ctx.cache.set(deepClone(ctx.initialCache));
    }
  );
}

// hygiene-ignore single-use -- Keep save closure construction separate from its later toolbar invocation.
/**
 * Creates a save execution closure routing export requests.
 *
 * @param ctx - Save callbacks and metadata for the current table state.
 *
 * @returns Save closure bound to the provided context.
 */
// @terra-test-source docs.datatable.save.create-save
function createSave(ctx: SaveActionCtx): () => void {
  return (
    // @terra-test-source docs.datatable.save.create-save.execute
    (): void => {
      if (ctx.onExport) {
        ctx.onExport(ctx.payload);
        return;
      }
      if (ctx.onSave) {
        runSave(ctx.onSave, ctx.payload);
        return;
      }
      // Use a local download when no host save handler is configured.

      (ctx.downloadBundle ?? download)(ctx.payload, ctx.exportName ?? '_data.json');
    }
  );
}

// hygiene-ignore single-use -- Keep handler arity dispatch named to preserve the save callback contract.
/**
 * Invokes a save handler that may accept either zero or one payload argument.
 *
 * @param save - Save handler from the table configuration.
 * @param payload - Export bundle passed to handlers that accept an argument.
 *
 */
// @terra-test-source docs.datatable.save.run-save
function runSave(save: NonNullable<SaveActionCtx['onSave']>, payload: InterfaceExportBundle): void {
  if (save.length > 0) (save as (bundle: InterfaceExportBundle) => void)(payload);
  else (save as () => void)();
}

/**
 * Resolves whether the current table state differs from the comparison snapshot.
 *
 * @param changed - Optional change flag already computed by the caller.
 * @param changeCtx - Optional contexts used to compare current and baseline state.
 *
 * @returns True when exportable changes are present.
 */
// @terra-test-source docs.datatable.save.has-changes
export function hasChanges({ changed, changeContext: changeCtx }: { changed?: boolean | undefined; changeContext?: ChangeDetectionCtx | undefined }): boolean {
  if (typeof changed === 'boolean') return changed;
  if (!changeCtx) return false;
  const baseline = changeCtx.compareInterface ?? changeCtx.view;
  const mergeKey = baseline.mergeKey ?? '';
  const base = createBaselineSnapshot(changeCtx, mergeKey);
  // hygiene-ignore single-use -- Keep the next-state snapshot named beside the baseline comparison.
  const next = JSON.stringify({
    interface: toComparableInterface(baseline),
    mutations: normMutations(changeCtx.compareMutations ?? [], mergeKey, base.mask),
    ui: normUi(changeCtx.compareUi ?? changeCtx.payload.ui),
  });
  return base.payload !== next;
}

/*//////////////////////////////////////////////////
SAVE COMPONENT
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep save controls as a named component boundary shared by toolbars.
/**
 * Renders the save/discard controls used in the data table toolbar.
 *
 * @param changed - Optional precomputed change flag.
 * @param changeCtx - Contexts used to compare current and baseline table state.
 * @param save - Save action overrides and callbacks.
 * @param discard - Discard action overrides and callbacks.
 * @param onDiscard - Fallback discard callback.
 * @param onSave - Fallback save callback.
 * @param discardCtx - Default context used to construct the discard action.
 * @param saveCtx - Default context used to construct the save action.
 * @param saveDisabled - Whether the caller disables the save button.
 * @param discardDisabled - Whether the caller disables the discard button.
 * @param className - Optional classes applied to the control group.
 * @param rest - Native wrapper props forwarded to the control group.
 *
 * @returns Button group when changes exist, otherwise null.
 */
// @terra-test-source docs.datatable.save.controls
export function SaveControls({
  changed,
  changeContext: changeCtx,
  save = {},
  discard = {},
  onDiscard,
  onSave,
  discardContext: discardCtx,
  saveContext: saveCtx,
  saveDisabled = false,
  discardDisabled = false,
  className,
  ...rest
}: SaveControlsProps): JSX.Element | null {
  // hygiene-ignore single-use -- Keep the change result named because it gates the entire controls render.
  const modified = useMemo(
    // @terra-test-source docs.datatable.save.controls.change-memo
    (): boolean => hasChanges({ changed, changeContext: changeCtx }),
    [changed, changeCtx],
  );

  // ACTION RESOLUTION
  if (!modified) return null;
  // @terra-test-source docs.datatable.save.controls.use-memo
  const discardActionCtx = discard.context ?? discardCtx;
  const executeDiscard = discard.onClick ?? onDiscard ?? (discardActionCtx ? createDiscard(discardActionCtx) : undefined);
  const saveActionCtx = save.context ?? saveCtx;
  const executeSave = save.onClick ?? onSave ?? (saveActionCtx ? createSave(saveActionCtx) : undefined);

  // RENDER
  return (
    <div className={cn('flex items-center gap-2 print:hidden', className)} {...rest}>
      <Button variant="tonal" onClick={executeDiscard} disabled={(discard.disabled ?? discardDisabled) || !executeDiscard}>
        Discard
      </Button>
      <Button onClick={executeSave} disabled={(save.disabled ?? saveDisabled) || !executeSave}>
        <SaveIcon className="size-4" />
        <span>Save</span>
      </Button>
    </div>
  );
}
