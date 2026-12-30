/**
 * src/components/datatable/editor/schema.tsx
 * Edits data table field definitions and their select options.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useStore } from '@nanostores/react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { collectUniqueValues, sortFieldsByName } from '../core/utils.js';
import { validType } from '../core/guards.js';

// COMPONENTS
import { Settings as SettingsIcon, TrashCan as DeleteIcon } from '@carbon/icons-react';
import { Button, Card, CardContent, CardHeader, CardTitle, MappedFormFields, Popover, PopoverContent, PopoverTrigger, Textarea } from '@terra-symposium/styling/ui';

// DATA
import { ATTR_TYPES } from '../core/utils.js';

// TYPES
import type { JSX } from 'react';
import type { EditorField, SchemaAttr, SubEditorProps } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a single schema field editor row.
 *
 * @param field - Schema field and its current source index.
 * @param update - Applies field changes at the given schema index.
 * @param drop - Removes the field at the given schema index.
 * @param fill - Finds unique source values for a field name.
 *
 * @returns Controls for editing one schema field.
 */
function SchemaRow({
  field,
  update,
  drop,
  fill,
}: {
  field: EditorField;
  update: (i: number, p: Partial<SchemaAttr>) => void;
  drop: (i: number) => void;
  fill: (k: string) => Record<string, string>;
}): JSX.Element {
  // ROW STATE
  const [json, setJson] = useState<string>('');

  // sync json representation of options
  useEffect(() => {
    const next: Record<string, string> = { ...field.aliases };
    (field.options || []).forEach((o) => {
      if (!next[o]) next[o] = '';
    });
    setJson(JSON.stringify(next, null, 2));
  }, [field.options, field.aliases]);

  // ROW RENDER
  return (
    <div className="grid grid-cols-[1fr_100px_32px_32px] items-center gap-2">
      <MappedFormFields
        layout="contents"
        fieldClassName="contents"
        labelClassName="sr-only"
        fields={[
          {
            type: 'input',
            label: 'Field name',
            value: field.name,
            onValueChange: (name) => update(field.index, { name }),
            controlClassName: 'h-7 font-mono text-xs',
          },
          {
            type: 'select',
            label: 'Field type',
            value: field.type,
            onValueChange: (val) => {
              const type = ATTR_TYPES.find((t) => t === val && t !== 'image');
              if (!type) return;
              if (type === 'select' && !field.options?.length) {
                const opts = Object.keys(fill(field.name));
                if (opts.length) return update(field.index, { type, options: opts });
              }
              update(field.index, { type });
            },
            options: ATTR_TYPES.filter((t) => t !== 'image').map((t) => ({ value: t, label: <span className="capitalize">{t}</span> })),
            controlClassName: 'h-7 text-xs capitalize',
          },
        ]}
      />
      {/* config */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 px-0" disabled={field.type !== 'select'}>
            <SettingsIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 space-y-2" align="end">
          <h4 className="font-medium">Configuration</h4>
          <Textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            onBlur={() => {
              try {
                const parsed = JSON.parse(json) as Record<string, string>;
                const aliases: Record<string, string> = {};
                Object.entries(parsed).forEach(([k, v]) => {
                  if (typeof v === 'string' && v.trim()) aliases[k] = v;
                });
                update(field.index, { options: Object.keys(parsed), aliases });
              } catch {
                toast.error('Invalid JSON');
              }
            }}
            className="h-48 font-mono text-xs"
            placeholder='{ "Value": "" }'
          />
        </PopoverContent>
      </Popover>
      {/* delete */}
      <Button variant="destructive" size="sm" className="h-7" onClick={() => drop(field.index)}>
        <DeleteIcon />
      </Button>
    </div>
  );
}

// hygiene-ignore single-use -- Keep the schema editor as a component boundary selected by the interface tab.
/**
 * Renders the schema definition editor.
 *
 * @param store - Mutable interface configuration store.
 * @param preview - Source rows used to suggest values for select fields.
 *
 * @returns The schema editor.
 */
export function SchemaEditor({ store, preview }: SubEditorProps & { preview: unknown[] }): JSX.Element {
  // EDITOR STATE
  const cfg = useStore(store);

  // GROUP
  // group fields by root object
  // hygiene-ignore single-use -- Memoize schema grouping because field updates rerender this editor independently.
  const groups = useMemo(() => {
    const all = sortFieldsByName(cfg.fields).map((f) => ({ ...f, index: cfg.fields.indexOf(f) }));
    const list = all
      .filter((f) => f.name.includes('.'))
      .reduce(
        (a, f) => {
          const name = f.name.split('.')[0] ?? '';
          const last = a[a.length - 1];
          if (last?.name === name) last.items.push(f);
          else a.push({ name, items: [f] });
          return a;
        },
        [] as { name: string; items: EditorField[] }[],
      );
    const root = all.filter((f) => !f.name.includes('.'));
    if (root.length) list.unshift({ name: 'General', items: root });
    return list;
  }, [cfg.fields]);

  // HANDLERS
  const update = (index: number, patch: Partial<SchemaAttr>): void => {
    // validate unique
    if (patch.name && cfg.fields.some((f, i) => i !== index && f.name.toLowerCase() === patch.name!.toLowerCase())) {
      toast.error('Name exists');
      return;
    }
    // update schema
    const next = [...cfg.fields];
    next[index] = { ...(next[index] ?? cfg.fields[index]!), ...patch };
    store.setKey('fields', next);
  };

  const fill = (name: string): Record<string, string> => {
    const paths = Array.from(new Set(cfg.sources.map((s) => s.mapping[name]).filter((p): p is string => typeof p === 'string' && p.trim().length > 0)));
    if (!paths.length || !preview.length) return {};
    const next: Record<string, string> = {};
    paths.forEach((p) => {
      collectUniqueValues(preview, p, { filter: (val) => val != null }).forEach((v) => {
        let key: string | null = null;
        if (typeof v === 'string') {
          const trimmed = v.trim();
          if (trimmed) key = trimmed;
        } else if (validType(['number', 'boolean'], v)) key = String(v);
        if (key && !next[key]) next[key] = '';
      });
    });
    return next;
  };

  // EDITOR RENDER
  return (
    <div className="space-y-4">
      {/* objects */}
      {groups.map((g, i) => (
        <Card key={`g-${i}`}>
          {/* group title */}
          <CardHeader className="pb-0">
            <CardTitle className="text-base">{g.name}</CardTitle>
          </CardHeader>
          {/* group fields */}
          <CardContent className="space-y-1">
            {g.items.map((f) => (
              <SchemaRow
                key={f.index}
                field={f}
                update={update}
                drop={(z) =>
                  store.setKey(
                    'fields',
                    cfg.fields.filter((_, i) => i !== z),
                  )
                }
                fill={fill}
              />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
