import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/editor/interface.tsx
 * Visual editor for schema, sources, and view.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// components
import { SchemaEditor as Schema } from './schema.js';
import { SourcesEditor as Sources } from './sources.js';
import { ViewEditor as View } from './view.js';
import { Button } from '@terra-symposium/styling/ui';

// icons
// prettier-ignore
import { assignCacheRows, extract, omitRecordKey, renameRecordKey, replaceListValue, replaceMappingValue, resolveCacheBucket, sortText, } from '../core/utils.js';
import { useStore } from '@nanostores/react';
import { isRecord } from '../core/guards.js';
import { Add as AddIcon } from '@carbon/icons-react';
import { List as ListIcon } from '@carbon/icons-react';
import { Map as MapIcon } from '@carbon/icons-react';
import { View as VisibleIcon } from '@carbon/icons-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
// types
import type { CacheRecord, DataSource, InterfaceConfig, SourceGroups } from '../core/types.js';
import type { MapStore } from 'nanostores';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Main Data Interface Component.
 *
 * @param props - Component props.
 * @returns Interface component.
 */
export function DataInterface({
  store,
  cache,
  onLoad,
}: {
  store: MapStore<InterfaceConfig>;
  cache: MapStore<CacheRecord>;
  onLoad?: (id: string) => void;
}): JSX.Element {
  /*//////////////////////////////////////////////////
	DATA
	//////////////////////////////////////////////////*/

  // STATE SNAPSHOTS
  // subscribe to interface and cache stores so editor state reflects external mutations
  const config = useStore(store);
  const data = useStore(cache);
  const [section, setSection] = useState<'schema' | 'sources' | 'view'>('schema');
  const [active, setActive] = useState<string | null>(config.sources[0]?.id || null);
  const [preview, setPreview] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const source = config.sources.find((s) => s.id === active);

  // FIELD DISCOVERY
  // derive keys from initial preview rows to seed mapping helpers
  const native = useMemo(() => {
    if (!preview.length) return [];
    const all = new Set<string>();
    preview.slice(0, 10).forEach((row) => extract(row).forEach((k) => all.add(k)));
    return Array.from(all);
  }, [preview]);
  // recognise virtual keys (added from interface, not in data)
  const groups = useMemo<SourceGroups>(() => {
    const v = new Set(source?.virtual || []);
    return {
      native: native.filter((k) => !v.has(k)).sort(sortText),
      inputs: Array.from(v).sort(sortText),
    };
  }, [native, source?.virtual]);
  const keys = useMemo(() => [...groups.native, ...groups.inputs], [groups]);

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // SOURCE PREVIEW SYNC
  // keep preview rows aligned with the active source and trigger one-time remote loads
  useEffect(() => {
    if (!source) {
      setPreview([]);
      setLoading(false);
      return;
    }
    const bucket = data[source.id];
    const { rows } = resolveCacheBucket(bucket);
    if (rows.length) {
      setPreview(rows);
      seen.current.delete(source.id);
      setLoading(false);
      return;
    }
    setPreview([]);
    if (seen.current.has(source.id)) setLoading(false);
    if (source.source === 'remote' && onLoad && !seen.current.has(source.id)) {
      setLoading(true);
      seen.current.add(source.id);
      console.debug('[DataInterface] Triggering onLoad for source', {
        id: source.id,
        sourceType: source.source,
      });
      void onLoad(source.id);
    }
  }, [source, data, onLoad, config.sources, store]);

  // prune requested sources when configuration updates
  useEffect(() => {
    const valid = new Set(config.sources.map((s) => s.id));
    seen.current.forEach((id) => {
      if (!valid.has(id)) seen.current.delete(id);
    });
  }, [config.sources]);

  // automap fields by name match (e.g. "About.id" maps to "About.id")
  useEffect(() => {
    if (!source || !keys.length) return;
    const next = { ...source.mapping };
    let mod = false;
    keys.forEach((k) => {
      if (Object.values(next).includes(k)) return;
      const match = config.fields.find((f) => f.name === k);
      if (match && !next[match.name]) {
        next[match.name] = k;
        mod = true;
      }
    });
    if (mod)
      store.setKey(
        'sources',
        config.sources.map((s) => (s.id === source.id ? { ...s, mapping: next } : s)),
      );
  }, [keys, config, source, store]);

  /*//////////////////////////////////////////////////
	ACTIONS
	//////////////////////////////////////////////////*/

  // SOURCE MUTATIONS
  // centralize source writes here so the sources editor can stay focused on rendering controls
  const updateSource = useCallback(
    (patch: Partial<DataSource>): void => {
      if (!source) return;
      store.setKey(
        'sources',
        config.sources.map((entry) => (entry.id === source.id ? { ...entry, ...patch } : entry)),
      );
    },
    [config.sources, source, store],
  );
  const withSourceRows = useCallback(
    (
      updater: (rows: Record<string, unknown>[]) => Record<string, unknown>[],
    ): Record<string, unknown>[] => {
      if (!source) return [];
      const bucket = data[source.id];
      const { rows } = resolveCacheBucket(bucket);
      const records = rows.map((row) => (isRecord(row) ? row : {}));
      const next = updater(records);
      cache.setKey(source.id, assignCacheRows(bucket, next));
      return records;
    },
    [cache, data, source],
  );
  const updateSourceMapping = useCallback(
    (key: string, value?: string): void => {
      if (!source) return;
      const next = replaceMappingValue(source.mapping, key);
      if (value) next[value] = key;
      updateSource({ mapping: next });
    },
    [source, updateSource],
  );
  const updateSourceConfig = useCallback(
    (section: 'overrides' | 'defaults', key: string, value: string): void => {
      if (!source || !key) return;
      const next = { ...source[section] };
      if (value) next[key] = value;
      else delete next[key];
      updateSource({ [section]: next } as Partial<DataSource>);
    },
    [source, updateSource],
  );
  const removeVirtualField = useCallback(
    (key: string): void => {
      if (!source) return;
      withSourceRows((rows) => rows.map((row) => omitRecordKey(row, key)));
      updateSource({
        mapping: replaceMappingValue(source.mapping, key),
        virtual: (source.virtual || []).filter((value) => value !== key),
      });
    },
    [source, updateSource, withSourceRows],
  );
  const renameVirtualField = useCallback(
    (oldKey: string, newKey: string): void => {
      if (!source || oldKey === newKey || !newKey.trim()) return;
      if (oldKey.includes('.')) {
        toast.error('Nested fields locked');
        return;
      }
      const rows = withSourceRows((current) => {
        if (
          current.length &&
          Object.prototype.hasOwnProperty.call(current[0] ?? {}, newKey) &&
          !(source.virtual || []).includes(oldKey)
        ) {
          toast.error('Key exists');
          return current;
        }
        return current.map((row) => renameRecordKey(row, oldKey, newKey));
      });
      if (
        rows.length &&
        Object.prototype.hasOwnProperty.call(rows[0] ?? {}, newKey) &&
        !(source.virtual || []).includes(oldKey)
      )
        return;
      updateSource({
        mapping: replaceMappingValue(source.mapping, oldKey, newKey),
        virtual: replaceListValue(source.virtual, oldKey, newKey),
      });
    },
    [source, updateSource, withSourceRows],
  );

  // ADDITIONS
  // keep section-specific add behaviour together because only the interface shell knows the current tab
  const add = (): void => {
    if (section === 'schema') {
      store.setKey('fields', [
        ...config.fields,
        { name: 'new.field', type: 'text', options: [], preview: true },
      ]);
      return;
    }
    if (section === 'view') return;
    if (!source) {
      toast.error('Source invalid');
      return;
    }
    const { rows } = resolveCacheBucket(data[source.id]);
    if (!rows.length) {
      toast.error('Source invalid');
      return;
    }
    const name = `new_field_${keys.length + 1}`;
    withSourceRows((current) => current.map((row) => ({ ...row, [name]: null })));
    updateSource({ virtual: [...(source.virtual || []), name] });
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
        ].map(({ value, label, icon: Icon }) => (
          <Button
            key={value}
            id={`datatable-editor-tab-${value}`}
            aria-controls={`datatable-editor-panel-${value}`}
            aria-selected={section === value}
            role="tab"
            variant={section === value ? 'default' : 'outline'}
            onClick={() => setSection(value)}
          >
            <Icon /> {label}
          </Button>
        ))}
      </div>

      {/* SCHEMA FIELDS */}
      <div
        role="tabpanel"
        id="datatable-editor-panel-schema"
        aria-labelledby="datatable-editor-tab-schema"
        hidden={section !== 'schema'}
        className="min-h-0 flex-1 overflow-y-auto"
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
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <View store={store} />
      </div>

      {/* DATA SOURCE FIELDS */}
      <div
        role="tabpanel"
        id="datatable-editor-panel-sources"
        aria-labelledby="datatable-editor-tab-sources"
        hidden={section !== 'sources'}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <Sources
          editor={{
            actions: {
              removeVirtualField,
              renameVirtualField,
              setActive,
              updateSource,
              updateSourceConfig,
              updateSourceMapping,
            },
            state: {
              active,
              fields: config.fields,
              groups,
              loading,
              preview,
              source,
              sources: config.sources,
            },
          }}
        />
      </div>
    </div>
  );
}
