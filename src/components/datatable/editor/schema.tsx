import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/editor/schema.tsx
 * Controls the schema of the data table for sources to feed into.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { ATTRIBUTE_TYPES, collectUniqueValues, sortFieldsByName } from '../core/utils.js';
import { useStore } from '@nanostores/react';
import { validateType } from '../core/guards.js';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
// components
import { Button } from '@terra-symposium/styling/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@terra-symposium/styling/ui';
import { Input } from '@terra-symposium/styling/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@terra-symposium/styling/ui';
// icons
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@terra-symposium/styling/ui';
import { Textarea } from '@terra-symposium/styling/ui';
import { Settings as SettingsIcon } from '@carbon/icons-react';
import { TrashCan as DeleteIcon } from '@carbon/icons-react';
// types
import type { AttributeType, SchemaAttribute, EditorField, SubEditorProps } from '../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

type JsonOptions = Record<string, string>;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a single schema field editor row.
 *
 * @param field - Field metadata.
 * @param update - Modification handler.
 * @param drop - Deletion handler.
 * @param fill - Option autofill handler.
 * @returns Row component.
 */
function SchemaRow({
  field,
  update,
  drop,
  fill,
}: {
  field: EditorField;
  update: (i: number, p: Partial<SchemaAttribute>) => void;
  drop: (i: number) => void;
  fill: (k: string) => Record<string, string>;
}): JSX.Element {
  // STATE
  const [json, setJson] = useState<string>('');

  // sync json representation of options
  useEffect(() => {
    const next: Record<string, string> = { ...field.aliases };
    (field.options || []).forEach((option) => {
      if (!next[option]) next[option] = '';
    });
    setJson(JSON.stringify(next, null, 2));
  }, [field.options, field.aliases]);

  // RENDER
  return (
    <div className="grid grid-cols-[1fr_100px_32px_32px] items-center gap-2">
      {/* name */}
      <Input
        value={field.name}
        onChange={(e) => update(field.index, { name: e.target.value })}
        className="h-7 font-mono text-xs"
      />
      {/* type */}
      <Select
        value={field.type}
        onValueChange={(type: AttributeType) => {
          if (type === 'select' && !field.options?.length) {
            const options = Object.keys(fill(field.name));
            if (options.length) return update(field.index, { type, options });
          }
          update(field.index, { type });
        }}
      >
        <SelectTrigger className="h-7 text-xs capitalize">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ATTRIBUTE_TYPES.filter((type) => type !== 'image').map((type) => (
            <SelectItem key={type} value={type} className="capitalize">
              {type}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
                const parsed = JSON.parse(json) as JsonOptions;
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

/**
 * Renders the schema definition editor.
 *
 * @param store - Configuration store.
 * @param preview - Data sample for autofill.
 * @returns Schema editor.
 */
export function SchemaEditor({
  store,
  preview,
}: SubEditorProps & { preview: unknown[] }): JSX.Element {
  // STATE
  const config = useStore(store);

  // GROUP
  // group fields by root object
  const groups = useMemo(() => {
    const all = sortFieldsByName(config.fields).map((field) => ({
      ...field,
      index: config.fields.indexOf(field),
    }));
    const list = all
      .filter((f) => f.name.includes('.'))
      .reduce(
        (acc, f) => {
          const name = f.name.split('.')[0] ?? '';
          const last = acc[acc.length - 1];
          if (last?.name === name) last.items.push(f);
          else acc.push({ name, items: [f] });
          return acc;
        },
        [] as { name: string; items: EditorField[] }[],
      );
    const root = all.filter((f) => !f.name.includes('.'));
    if (root.length) list.unshift({ name: 'General', items: root });
    return list;
  }, [config.fields]);

  // HANDLERS
  const update = (index: number, patch: Partial<SchemaAttribute>): void => {
    // validate unique
    if (
      patch.name &&
      config.fields.some(
        (f, i) => i !== index && f.name.toLowerCase() === patch.name!.toLowerCase(),
      )
    ) {
      toast.error('Name exists');
      return;
    }
    // update schema
    const next = [...config.fields];
    next[index] = { ...(next[index] ?? config.fields[index]!), ...patch };
    store.setKey('fields', next);
  };

  const fill = (name: string): Record<string, string> => {
    const paths = Array.from(
      new Set(
        config.sources
          .map((source) => source.mapping[name])
          .filter((path): path is string => typeof path === 'string' && path.trim().length > 0),
      ),
    );
    if (!paths.length || !preview.length) return {};
    const next: Record<string, string> = {};
    paths.forEach((path) => {
      collectUniqueValues(preview, path, { filter: (value) => value != null }).forEach((value) => {
        let key: string | null = null;
        if (typeof value === 'string') {
          const trimmed = value.trim();
          if (trimmed) key = trimmed;
        } else if (validateType(['number', 'boolean'], value)) key = String(value);
        if (key && !next[key]) next[key] = '';
      });
    });
    return next;
  };

  // RENDER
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
                    config.fields.filter((_, idx) => idx !== z),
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
