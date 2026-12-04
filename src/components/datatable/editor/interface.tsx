/**
 * src/components/datatable/editor/interface.tsx
 * Coordinates the schema, source, and view editors for a data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useStore } from '@nanostores/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { isRecord } from '../core/guards.js';
import {
  assignCacheRows,
  extract,
  omitRecordKey,
  renameRecordKey,
  replaceListVal,
  replaceMappingVal,
  resCacheBucket,
  sortText,
} from '../core/utils.js';

// COMPONENTS
import {
  Add as AddIcon,
  List as ListIcon,
  Map as MapIcon,
  View as VisibleIcon,
} from '@carbon/icons-react';
import { Button } from '@terra-symposium/styling/ui';
import { SchemaEditor as Schema } from './schema.js';
import { SrcsEditor as Sources } from './sources.js';
import { ViewEditor as View } from './view.js';

// DATA
import { MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS } from '../class-names.js';

// TYPES
import type { JSX } from 'react';
import type { MapStore } from 'nanostores';
import type { CacheRecord, DataSrc, InterfaceCfg, SrcGroups } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the interface editor as the component boundary that owns the editor tabs.
/**
 * Manages interface settings and previews for a data table.
 *
 * @param store - Mutable interface configuration store.
 * @param cache - Mutable source-row cache.
 * @param onLoad - Optional callback for loading a remote source preview.
 *
 * @returns The data table interface editor.
 */
export function DataInterface({
  store,
  cache,
  onLoad,
}: {
  store: MapStore<InterfaceCfg>;
  cache: MapStore<CacheRecord>;
  onLoad?: (id: string) => void;
}): JSX.Element {
  /*//////////////////////////////////////////////////
	DATA
	//////////////////////////////////////////////////*/

  // STATE SNAPSHOTS
  // subscribe to interface and cache stores so editor state reflects external mutations
  const cfg = useStore(store);
  const data = useStore(cache);
  const [section, setSection] = useState<'schema' | 'sources' | 'view'>('schema');
  const [active, setActive] = useState<string | null>(cfg.sources[0]?.id || null);
  const [preview, setPreview] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const src = cfg.sources.find((s) => s.id === active);

  // FIELD DISCOVERY
  // derive keys from initial preview rows to seed mapping helpers
  const native = useMemo(() => {
    if (!preview.length) return [];
    const all = new Set<string>();
    preview.slice(0, 10).forEach((r) => extract(r).forEach((k) => all.add(k)));
    return Array.from(all);
  }, [preview]);
  // recognise virtual keys (added from interface, not in data)
  const groups = useMemo<SrcGroups>(() => {
    const v = new Set(src?.virtual || []);
    return {
      native: native.filter((k) => !v.has(k)).sort(sortText),
      inputs: Array.from(v).sort(sortText),
    };
  }, [native, src?.virtual]);
  const keys = useMemo(() => [...groups.native, ...groups.inputs], [groups]);

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // SOURCE PREVIEW SYNC
  // keep preview rows aligned with the active source and trigger one-time remote loads
  useEffect(() => {
    if (!src) {
      setPreview([]);
      setLoading(false);
      return;
    }
    const { rows } = resCacheBucket(data[src.id]);
    if (rows.length) {
      setPreview(rows);
      seen.current.delete(src.id);
      setLoading(false);
      return;
    }
    setPreview([]);
    if (seen.current.has(src.id)) setLoading(false);
    if (src.source === 'remote' && onLoad && !seen.current.has(src.id)) {
      setLoading(true);
      seen.current.add(src.id);
      console.debug('[DataInterface] Triggering onLoad for source', {
        id: src.id,
        sourceType: src.source,
      });
      void onLoad(src.id);
    }
  }, [src, data, onLoad, cfg.sources, store]);

  // prune requested sources when configuration updates
  useEffect(() => {
    const valid = new Set(cfg.sources.map((s) => s.id));
    seen.current.forEach((i) => {
      if (!valid.has(i)) seen.current.delete(i);
    });
  }, [cfg.sources]);

  // automap fields by name match (e.g. "About.id" maps to "About.id")
  useEffect(() => {
    if (!src || !keys.length) return;
    const next = { ...src.mapping };
    let mod = false;
    keys.forEach((k) => {
      if (Object.values(next).includes(k)) return;
      const match = cfg.fields.find((f) => f.name === k);
      if (match && !next[match.name]) {
        next[match.name] = k;
        mod = true;
      }
    });
    if (mod)
      store.setKey(
        'sources',
        cfg.sources.map((s) => (s.id === src.id ? { ...s, mapping: next } : s)),
      );
  }, [keys, cfg, src, store]);

  /*//////////////////////////////////////////////////
	ACTIONS
	//////////////////////////////////////////////////*/

  // SOURCE MUTATIONS
  // centralize source writes here so the sources editor can stay focused on rendering controls
  const updateSrc = useCallback(
    (patch: Partial<DataSrc>): void => {
      if (!src) return;
      store.setKey(
        'sources',
        cfg.sources.map((e) => (e.id === src.id ? { ...e, ...patch } : e)),
      );
    },
    [cfg.sources, src, store],
  );
  const withSrcRows = useCallback(
    (
      updater: (rows: Record<string, unknown>[]) => Record<string, unknown>[],
    ): Record<string, unknown>[] => {
      if (!src) return [];
      const bucket = data[src.id];
      const { rows } = resCacheBucket(bucket);
      const records = rows.map((r) => (isRecord(r) ? r : {}));
      // hygiene-ignore single-use -- Keep updated rows named while the cache receives them and the caller retains its working rows.
      const next = updater(records);
      cache.setKey(src.id, assignCacheRows(bucket, next));
      return records;
    },
    [cache, data, src],
  );
  // hygiene-ignore single-use -- Keep the mapping action stable for the source editor's memoized handler props.
  const updateSrcMapping = useCallback(
    (key: string, val?: string): void => {
      if (!src) return;
      const next = replaceMappingVal(src.mapping, key);
      if (val) next[val] = key;
      updateSrc({ mapping: next });
    },
    [src, updateSrc],
  );
  // hygiene-ignore single-use -- Keep the config action stable for the source editor's memoized handler props.
  const updateSrcCfg = useCallback(
    (section: 'overrides' | 'defaults', key: string, val: string): void => {
      if (!src || !key) return;
      const next = { ...src[section] };
      if (val) next[key] = val;
      else delete next[key];
      updateSrc({ [section]: next } as Partial<DataSrc>);
    },
    [src, updateSrc],
  );
  // hygiene-ignore single-use -- Keep virtual-field removal stable for the source editor's memoized handler props.
  const removeVirtualField = useCallback(
    (key: string): void => {
      if (!src) return;
      withSrcRows((rows) => rows.map((r) => omitRecordKey(r, key)));
      updateSrc({
        mapping: replaceMappingVal(src.mapping, key),
        virtual: (src.virtual || []).filter((v) => v !== key),
      });
    },
    [src, updateSrc, withSrcRows],
  );
  // hygiene-ignore single-use -- Keep virtual-field rename stable for the source editor's memoized handler props.
  const renameVirtualField = useCallback(
    (oldKey: string, newKey: string): void => {
      if (!src || oldKey === newKey || !newKey.trim()) return;
      if (oldKey.includes('.')) {
        toast.error('Nested fields locked');
        return;
      }
      const rows = withSrcRows((curr) => {
        if (
          curr.length &&
          Object.prototype.hasOwnProperty.call(curr[0] ?? {}, newKey) &&
          !(src.virtual || []).includes(oldKey)
        ) {
          toast.error('Key exists');
          return curr;
        }
        return curr.map((r) => renameRecordKey(r, oldKey, newKey));
      });
      if (
        rows.length &&
        Object.prototype.hasOwnProperty.call(rows[0] ?? {}, newKey) &&
        !(src.virtual || []).includes(oldKey)
      )
        return;
      updateSrc({
        mapping: replaceMappingVal(src.mapping, oldKey, newKey),
        virtual: replaceListVal(src.virtual, oldKey, newKey),
      });
    },
    [src, updateSrc, withSrcRows],
  );

  // ADDITIONS
  // keep section-specific add behaviour together because only the interface shell knows the current tab
  // hygiene-ignore single-use -- Keep the selected-tab add action separate from its source/schema/view branches.
  const add = (): void => {
    if (section === 'schema') {
      store.setKey('fields', [
        ...cfg.fields,
        { name: 'new.field', type: 'text', options: [], preview: true },
      ]);
      return;
    }
    if (section === 'view') return;
    if (!src) {
      toast.error('Source invalid');
      return;
    }
    const { rows } = resCacheBucket(data[src.id]);
    if (!rows.length) {
      toast.error('Source invalid');
      return;
    }
    const name = `new_field_${keys.length + 1}`;
    withSrcRows((curr) => curr.map((r) => ({ ...r, [name]: null })));
    updateSrc({ virtual: [...(src.virtual || []), name] });
  };

  /*//////////////////////////////////////////////////
	RENDER
	//////////////////////////////////////////////////*/

  // RENDER
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* CONTROLS */}
      {/* tabs trigger */}
      <div role="tablist" className="flex gap-2">
        {[
          { value: 'sources' as const, label: 'Sources', icon: MapIcon },
          { value: 'schema' as const, label: 'Schema', icon: ListIcon },
          { value: 'view' as const, label: 'View', icon: VisibleIcon },
        ].map(({ value: v, label: l, icon: Icon }) => (
          <Button
            key={v}
            id={`datatable-editor-tab-${v}`}
            aria-controls={`datatable-editor-panel-${v}`}
            aria-selected={section === v}
            role="tab"
            variant={section === v ? 'default' : 'outline'}
            onClick={() => setSection(v)}
          >
            <Icon /> {l}
          </Button>
        ))}
      </div>

      {/* SCHEMA FIELDS */}
      <div
        role="tabpanel"
        id="datatable-editor-panel-schema"
        aria-labelledby="datatable-editor-tab-schema"
        hidden={section !== 'schema'}
        className={MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS}
      >
        {/* existing fields */}
        <Schema store={store} preview={preview} />
        {/* new field */}
        <Button onClick={add} className="ml-auto mt-2">
          <AddIcon /> Field
        </Button>
      </div>

      {/* VIEW CONFIGURATION */}
      <div
        role="tabpanel"
        id="datatable-editor-panel-view"
        aria-labelledby="datatable-editor-tab-view"
        hidden={section !== 'view'}
        className={MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS}
      >
        <View store={store} />
      </div>

      {/* DATA SOURCE FIELDS */}
      <div
        role="tabpanel"
        id="datatable-editor-panel-sources"
        aria-labelledby="datatable-editor-tab-sources"
        hidden={section !== 'sources'}
        className={MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS}
      >
        <Sources
          editor={{
            actions: {
              removeVirtualField,
              renameVirtualField,
              setActive,
              updateSource: updateSrc,
              updateSourceConfig: updateSrcCfg,
              updateSourceMapping: updateSrcMapping,
            },
            state: {
              active,
              fields: cfg.fields,
              groups,
              loading,
              preview,
              source: src,
              sources: cfg.sources,
            },
          }}
        />
      </div>
    </div>
  );
}
