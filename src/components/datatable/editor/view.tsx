import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/editor/view.tsx
 * Compact column group editor for the data table configuration dialog.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { coerceViewConfig, createId, fieldLabel } from '../core/utils.js';
import { useStore } from '@nanostores/react';
import { useMemo, useState } from 'react';
// components
import { Button } from '@terra-symposium/styling/ui';
import { Card, CardContent, CardHeader } from '@terra-symposium/styling/ui';
// icons
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@terra-symposium/styling/ui';
import { Input } from '@terra-symposium/styling/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@terra-symposium/styling/ui';
import { Add as AddIcon } from '@carbon/icons-react';
import { Close as CloseIcon } from '@carbon/icons-react';
// types
import type { FieldOption, SchemaAttribute, SubEditorProps, ViewGroup } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/**
 * Renders the compact view-group editor used inside the data table config dialog.
 *
 * @param props - Provides the configuration store reference.
 * @returns JSX element describing the editor UI.
 */
export function ViewEditor({ store }: SubEditorProps): JSX.Element {
  // STORES
  const config = useStore(store);
  const [picker, setPicker] = useState<string | null>(null);

  // MEMOS
  const view = useMemo(() => coerceViewConfig(config.view), [config.view]);
  const fields = useMemo<FieldOption[]>(
    () =>
      config.fields
        .slice()
        .sort((a, b) =>
          fieldLabel(a).localeCompare(fieldLabel(b), undefined, {
            sensitivity: 'base',
            numeric: true,
          }),
        )
        .map((field) => ({ name: field.name, label: fieldLabel(field) })),
    [config.fields],
  );

  // HANDLERS
  const setView = (groups: typeof view.groups): void => {
    const order = groups.flatMap((group) =>
      group.fields.map((field) => field.trim()).filter(Boolean),
    );
    const names = new Set<string>(order);
    store.setKey('view', { groups });
    if (!config.fields?.length) return;
    if (!order.length) return;
    let changed = false;
    const next = config.fields.map((field) => {
      const shouldHide = !names.has(field.name);
      const currentHidden = Boolean(field.hidden);
      if (currentHidden === shouldHide) return field;
      changed = true;
      return { ...field, hidden: shouldHide };
    });
    const byName = new Map(next.map((field) => [field.name, field] as const));
    const ordered: SchemaAttribute[] = [];
    order.forEach((name) => {
      const field = byName.get(name);
      if (field) {
        ordered.push(field);
        byName.delete(name);
      }
    });
    const reordered = [...ordered, ...next.filter((field) => byName.has(field.name))];
    if (!changed) {
      changed =
        reordered.length !== config.fields.length ||
        reordered.some((field, index) => field.name !== config.fields[index]?.name);
    }
    if (changed) store.setKey('fields', reordered);
  };
  const setGroup = (groupId: string, update: (group: ViewGroup) => ViewGroup): void =>
    setView(view.groups.map((group) => (group.id === groupId ? update(group) : group)));
  const setLabel = (groupId: string, value: string): void => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setGroup(groupId, (group) => ({ ...group, label: trimmed }));
  };

  // RENDER
  return (
    <div className="space-y-3">
      {/* GROUPS */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {view.groups.map((group) => (
          <Card key={group.id} className="border border-primary-6 shadow-none">
            <CardHeader className="flex flex-row flex-nowrap gap-x-2 space-y-0 px-3 py-2">
              {/* name */}
              <Input
                defaultValue={group.label}
                onBlur={(event) => {
                  setLabel(group.id, event.currentTarget.value);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  setLabel(group.id, event.currentTarget.value);
                  event.currentTarget.blur();
                }}
              />
              {/* delete */}
              <Button
                variant="destructive"
                size="icon"
                onClick={() => {
                  setView(view.groups.filter((current) => current.id !== group.id));
                }}
              >
                <CloseIcon />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 px-3 pb-3">
              {/* existing fields */}
              <div className="flex flex-col gap-1.5">
                {group.fields.map((name) => (
                  <div
                    key={`${group.id}-${name}`}
                    className="flex items-center justify-between rounded border border-primary-6 px-2 py-1 text-xs"
                  >
                    <span className="truncate text-primary-12">
                      {fields.find((option) => option.name === name)?.label ?? name}
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setGroup(group.id, (current) => ({
                          ...current,
                          fields: current.fields.filter((fieldName) => fieldName !== name),
                        }));
                      }}
                    >
                      <CloseIcon />
                    </Button>
                  </div>
                ))}
              </div>
              {/* new fields*/}
              <div className="flex items-center justify-between gap-2">
                <Popover
                  open={picker === group.id}
                  onOpenChange={(open) => setPicker(open ? group.id : null)}
                >
                  <PopoverTrigger asChild>
                    <Button variant="tonal" size="sm" className="ml-auto">
                      <AddIcon />
                      Add field
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-60 p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search fields…" />
                      <CommandList>
                        <CommandGroup>
                          {fields.map((option) => (
                            <CommandItem
                              key={`${group.id}-${option.name}`}
                              value={option.name}
                              disabled={group.fields.includes(option.name)}
                              onSelect={() => {
                                if (group.fields.includes(option.name)) return;
                                setGroup(group.id, (current) => ({
                                  ...current,
                                  fields: [...current.fields, option.name],
                                }));
                                setPicker(null);
                              }}
                            >
                              <span className="truncate">{option.label}</span>
                              {group.fields.includes(option.name) ? (
                                <span className="ml-auto text-[10px] uppercase text-primary-8">
                                  Added
                                </span>
                              ) : null}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {/* NEW GROUP*/}
      <Button
        onClick={() => {
          setView([
            ...view.groups,
            { id: createId(), label: `Group ${view.groups.length + 1}`, fields: [] },
          ]);
        }}
      >
        <AddIcon />
        New group
      </Button>
    </div>
  );
}
