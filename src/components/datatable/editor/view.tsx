/**
 * src/components/datatable/editor/view.tsx
 * Edits table view groups and their field ordering.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useStore } from '@nanostores/react';
import { useMemo, useState } from 'react';
import { coerceViewCfg, createId, fieldLabel } from '../core/utils.js';

// COMPONENTS
import { Add as AddIcon, Close as CloseIcon } from '@carbon/icons-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Cmd,
  CmdGroup,
  CmdInput,
  CmdItem,
  CmdList,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@terra-symposium/styling/ui';

// TYPES
import type { JSX } from 'react';
import type { FieldOpt, SchemaAttr, SubEditorProps, ViewGroup } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep view editing as a named tab component within the interface editor.
/**
 * Edits the view groups and field order stored in the table configuration.
 *
 * @param store - Mutable interface configuration store.
 *
 * @returns The view-group editor.
 */
export function ViewEditor({ store }: SubEditorProps): JSX.Element {
  // STORES
  const cfg = useStore(store);
  const [picker, setPicker] = useState<string | null>(null);

  // MEMOS
  const view = useMemo(() => coerceViewCfg(cfg.view), [cfg.view]);
  const fields = useMemo<FieldOpt[]>(
    () =>
      cfg.fields
        .slice()
        .sort((a, b) =>
          fieldLabel(a).localeCompare(fieldLabel(b), undefined, {
            sensitivity: 'base',
            numeric: true,
          }),
        )
        .map((f) => ({ name: f.name, label: fieldLabel(f) })),
    [cfg.fields],
  );

  // HANDLERS
  const setView = (groups: typeof view.groups): void => {
    const order = groups.flatMap((g) => g.fields.map((f) => f.trim()).filter(Boolean));
    const names = new Set<string>(order);
    store.setKey('view', { groups });
    if (!cfg.fields?.length) return;
    if (!order.length) return;
    let changed = false;
    const next = cfg.fields.map((f) => {
      const shouldHide = !names.has(f.name);
      if (Boolean(f.hidden) === shouldHide) return f;
      changed = true;
      return { ...f, hidden: shouldHide };
    });
    const byName = new Map(next.map((f) => [f.name, f] as const));
    const ordered: SchemaAttr[] = [];
    order.forEach((n) => {
      const field = byName.get(n);
      if (field) {
        ordered.push(field);
        byName.delete(n);
      }
    });
    const reordered = [...ordered, ...next.filter((f) => byName.has(f.name))];
    if (!changed)
      changed =
        reordered.length !== cfg.fields.length ||
        reordered.some((f, i) => f.name !== cfg.fields[i]?.name);
    if (changed) store.setKey('fields', reordered);
  };
  const setGroup = (groupId: string, update: (group: ViewGroup) => ViewGroup): void =>
    setView(view.groups.map((g) => (g.id === groupId ? update(g) : g)));
  const setLabel = (groupId: string, val: string): void => {
    const trimmed = val.trim();
    if (!trimmed) return;
    setGroup(groupId, (group) => ({ ...group, label: trimmed }));
  };

  // RENDER
  return (
    <div className="space-y-3">
      {/* GROUPS */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {view.groups.map((g) => (
          <Card key={g.id} className="border border-primary-6 shadow-none">
            <CardHeader className="flex flex-row flex-nowrap gap-x-2 space-y-0 px-3 py-2">
              {/* name */}
              <Input
                defaultValue={g.label}
                onBlur={(event) => {
                  setLabel(g.id, event.currentTarget.value);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  setLabel(g.id, event.currentTarget.value);
                  event.currentTarget.blur();
                }}
              />
              {/* delete */}
              <Button
                variant="destructive"
                size="icon"
                onClick={() => {
                  setView(view.groups.filter((c) => c.id !== g.id));
                }}
              >
                <CloseIcon />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 px-3 pb-3">
              {/* existing fields */}
              <div className="flex flex-col gap-1.5">
                {g.fields.map((n) => (
                  <div
                    key={`${g.id}-${n}`}
                    className="flex items-center justify-between rounded border border-primary-6 px-2 py-1 text-xs"
                  >
                    <span className="truncate text-primary-12">
                      {fields.find((o) => o.name === n)?.label ?? n}
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setGroup(g.id, (curr) => ({
                          ...curr,
                          fields: curr.fields.filter((f) => f !== n),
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
                  open={picker === g.id}
                  onOpenChange={(open) => setPicker(open ? g.id : null)}
                >
                  <PopoverTrigger asChild>
                    <Button variant="tonal" size="sm" className="ml-auto">
                      <AddIcon />
                      Add field
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-60 p-0" align="start">
                    <Cmd>
                      <CmdInput placeholder="Search fields…" />
                      <CmdList>
                        <CmdGroup>
                          {fields.map((o) => (
                            <CmdItem
                              key={`${g.id}-${o.name}`}
                              value={o.name}
                              disabled={g.fields.includes(o.name)}
                              onSelect={() => {
                                if (g.fields.includes(o.name)) return;
                                setGroup(g.id, (curr) => ({
                                  ...curr,
                                  fields: [...curr.fields, o.name],
                                }));
                                setPicker(null);
                              }}
                            >
                              <span className="truncate">{o.label}</span>
                              {g.fields.includes(o.name) ? (
                                <span className="ml-auto text-[10px] uppercase text-primary-8">
                                  Added
                                </span>
                              ) : null}
                            </CmdItem>
                          ))}
                        </CmdGroup>
                      </CmdList>
                    </Cmd>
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
