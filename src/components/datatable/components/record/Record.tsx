import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/record/Record.tsx
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { createId, get, isNamed, normalizeDraft, setDeep } from '../../core/utils.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
// components
import { Field } from '../field/Inputs.js';
import { Button } from '@terra-symposium/styling/ui';
import { Label } from '@terra-symposium/styling/ui';
import { ScrollArea } from '@terra-symposium/styling/ui';
// icons
// prettier-ignore
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger, } from '@terra-symposium/styling/ui';
import { Add as AddIcon } from '@carbon/icons-react';
// types
import type { DataRecord, SchemaAttribute, TagsOption } from '../../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Props for the `AddSheet` component.
 */
export interface AddSheetProps {
  schema: SchemaAttribute[];
  options: Record<string, TagsOption[]>;
  onConfirm: (record: DataRecord) => void;
  createDraft?: () => DataRecord;
}

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/**
 * Presents a sheet UI for crafting a new record based on the provided schema.
 *
 * @param props - Component props.
 * @returns Sheet element.
 */
export function AddSheet({ schema, options, onConfirm, createDraft }: AddSheetProps): JSX.Element {
  /*//////////////////////////////////////////////////
	STATE
	//////////////////////////////////////////////////*/

  // STATE
  const [open, setOpen] = useState(false);
  const buildDraft = useCallback((): DataRecord => {
    const draft = normalizeDraft({ _id: createId() }, createDraft?.());
    schema.forEach((field) => {
      if (!isNamed(field) || field.hidden || field.name.includes('.')) return;
      if (Object.prototype.hasOwnProperty.call(draft, field.name)) return;
      draft[field.name] = field.type === 'boolean' ? false : '';
    });
    return draft;
  }, [createDraft, schema]);
  const [draft, setDraft] = useState<DataRecord>(() => buildDraft());

  /*//////////////////////////////////////////////////
	GROUPING
	//////////////////////////////////////////////////*/

  // GROUPS
  const groups = useMemo(
    () =>
      Array.from(
        schema
          .reduce((map, field) => {
            if (!isNamed(field) || field.hidden) return map;
            const name = field.name.includes('.') ? String(field.name.split('.')[0]) : 'General';
            (map.get(name) ?? (map.set(name, []), map.get(name)!)).push(field);
            return map;
          }, new Map<string, (SchemaAttribute & { name: string })[]>())
          .entries(),
      ),
    [schema],
  );

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // CREATE DRAFT
  useEffect(() => {
    if (!open) return;
    setDraft(buildDraft());
  }, [open, buildDraft]);

  /*//////////////////////////////////////////////////
	RENDER
	//////////////////////////////////////////////////*/

  // RENDER
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* TRIGGER */}
      <SheetTrigger asChild>
        <Button variant="tonal" className="h-9 gap-2 px-4 shadow-sm active:scale-95">
          <AddIcon />
        </Button>
      </SheetTrigger>
      {/* FORM */}
      <SheetContent className="flex w-full flex-col sm:max-w-xl">
        {/* header */}
        <SheetHeader>
          <SheetTitle>New Record</SheetTitle>
        </SheetHeader>
        {/* form */}
        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-8 py-6">
            {groups.map(([name, fields]) => (
              <div key={name} className="flex flex-col gap-4">
                <h4 className="text-sm font-semibold text-primary-12">{name}</h4>
                {fields.map((field) => (
                  <div key={field.name} className="flex flex-col">
                    <Label className="mb-1">{field.name.split('.').pop()}</Label>
                    <Field
                      value={get(draft, field.name)}
                      attribute={field}
                      record={draft}
                      options={options}
                      update={(value) =>
                        setDraft((previous) => setDeep(previous, field.name, value))
                      }
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </ScrollArea>
        {/* action */}
        <SheetFooter>
          <Button
            onClick={() => {
              onConfirm(draft);
              setOpen(false);
            }}
          >
            Create
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export default AddSheet;
