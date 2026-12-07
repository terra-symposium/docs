/**
 * src/components/datatable/components/record/Record.tsx
 * Record creation sheet backed by the data-table schema and field controls.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createId, get, isNamed, normDraft, setDeep } from '../../core/utils.js';

// COMPONENTS
import { Button, Label, ScrollArea, Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@terra-symposium/styling/ui';
import { Field } from '../field/Inputs.js';
import { Add as AddIcon } from '@carbon/icons-react';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../../lib/docs/layout-classes.js';

// TYPES
import type { JSX } from 'react';
import type { DataRecord, SchemaAttr, TagsOpt } from '../../core/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the add-sheet prop shape named as its component contract.
/**
 * Schema, option data, and callbacks used to create a record in the add sheet.
 */
interface AddSheetProps {
  schema: SchemaAttr[];
  options: Record<string, TagsOpt[]>;
  onConfirm: (record: DataRecord) => void;
  createDraft?: () => DataRecord;
}

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep AddSheet exported for its DataTable toolbar consumer.
/**
 * Presents a sheet UI for crafting a new record based on the provided schema.
 *
 * @param schema - Visible fields used to build the initial record and form.
 * @param opts - Select and tag options keyed by field name.
 * @param onConfirm - Receives the completed record when the user creates it.
 * @param createDraft - Optional factory for additional default record values.
 *
 * @returns Sheet element.
 */
// @terra-test-source docs.datatable.record.add-sheet
export function AddSheet({ schema, options: opts, onConfirm, createDraft }: AddSheetProps): JSX.Element {
  /*//////////////////////////////////////////////////
	STATE
	//////////////////////////////////////////////////*/

  // STATE
  const [open, setOpen] = useState(false);
  // @terra-test-source docs.datatable.record.build-draft
  const buildDraft = useCallback(
    // @terra-test-source docs.datatable.record.build-draft-callback
    (): DataRecord => {
      const draft = normDraft({ _id: createId() }, createDraft?.());
      schema.forEach(
        // @terra-test-source docs.datatable.record.schema-defaults
        (f) => {
          if (!isNamed(f) || f.hidden || f.name.includes('.')) return;
          if (Object.prototype.hasOwnProperty.call(draft, f.name)) return;
          draft[f.name] = f.type === 'boolean' ? false : '';
        },
      );
      return draft;
    },
    [createDraft, schema],
  );
  const [draft, setDraft] = useState<DataRecord>(
    // @terra-test-source docs.datatable.record.initial-draft
    () => buildDraft(),
  );

  /*//////////////////////////////////////////////////
	GROUPING
	//////////////////////////////////////////////////*/

  // GROUPS
  // hygiene-ignore single-use -- Memoize schema grouping so unrelated state changes do not regroup fields.
  const groups = useMemo(
    // @terra-test-source docs.datatable.record.visible-fields
    () =>
      Array.from(
        schema
          .reduce(
            // @terra-test-source docs.datatable.record.group-schema
            (m, f) => {
              if (!isNamed(f) || f.hidden) return m;
              const name = f.name.includes('.') ? String(f.name.split('.')[0]) : 'General';
              (m.get(name) ?? (m.set(name, []), m.get(name)!)).push(f);
              return m;
            },
            new Map<string, (SchemaAttr & { name: string })[]>(),
          )
          .entries(),
      ),
    [schema],
  );

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // CREATE DRAFT
  useEffect(
    // @terra-test-source docs.datatable.record.reset-on-open-effect
    () => {
      if (!open) return;
      setDraft(buildDraft());
    },
    [open, buildDraft],
  );

  /*//////////////////////////////////////////////////
	RENDER
	//////////////////////////////////////////////////*/

  // RENDER
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* TRIGGER */}
      <SheetTrigger asChild>
        <Button variant="tonal" aria-label="Add record" className="h-9 gap-2 px-4 shadow-sm active:scale-95">
          <AddIcon />
        </Button>
      </SheetTrigger>
      {/* FORM */}
      <SheetContent className="flex w-full flex-col sm:max-w-xl">
        {/* HEADER */}
        <SheetHeader>
          <SheetTitle>New Record</SheetTitle>
        </SheetHeader>
        {/* FORM */}
        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-8 py-6">
            {groups.map(
              // @terra-test-source docs.datatable.record.render-groups
              ([n, f]) => (
                <div key={n} className="flex flex-col gap-4">
                  <h4 className="text-sm font-semibold text-primary-12">{n}</h4>
                  {f.map(
                    // @terra-test-source docs.datatable.record.render-fields
                    (f) => (
                      <div key={f.name} className={DOCS_LAYOUT_CLASSES.column}>
                        <Label className="mb-1">{f.name.split('.').pop()}</Label>
                        <Field
                          value={get(draft, f.name)}
                          attribute={f}
                          record={draft}
                          options={opts}
                          update={
                            // @terra-test-source docs.datatable.record.update-field
                            (val) =>
                              setDraft(
                                // @terra-test-source docs.datatable.record.apply-field-update
                                (prev) => setDeep(prev, f.name, val),
                              )
                          }
                        />
                      </div>
                    ),
                  )}
                </div>
              ),
            )}
          </div>
        </ScrollArea>
        {/* ACTION */}
        <SheetFooter>
          <Button
            onClick={
              // @terra-test-source docs.datatable.record.confirm
              () => {
                onConfirm(draft);
                setOpen(false);
              }
            }
          >
            Create
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
