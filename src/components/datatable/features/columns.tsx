/**
 * src/components/datatable/features/columns.tsx
 * Builds visible table columns from schema fields and view settings.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import {
  coerceViewCfg,
  fieldLabel,
  get,
  getAccessorKey,
  isNamed,
  res,
  resPreviewField,
  toStr,
} from '../core/utils.js';

// COMPONENTS
import { Cell, Field } from '../components/field/Inputs.js';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@terra-symposium/styling/ui';

// TYPES
import type { CellContext } from '@tanstack/react-table';
import type { JSX } from 'react';
import type { DataRecord, DataTableProps, SchemaAttr, TableCol } from '../core/types.js';

/*//////////////////////////////////////////////////
COLUMN TYPES
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep this named type because it documents the column builder's multi-source input contract.
/**
 * Inputs used to resolve explicit, grouped, and schema-derived columns.
 */
type CreateColsProps = {
  custom: TableCol[];
  data: DataRecord[];
  fields: SchemaAttr[];
  handleUpdate?: ((id: string, col: string, val: unknown) => void) | undefined;
  loading?: boolean | undefined;
  options: NonNullable<DataTableProps['options']>;
  slots: NonNullable<DataTableProps['slots']>;
  view: unknown;
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// STABLE COLUMN IDS
// Keep column identity logic centralized so ordering and visibility use the same key.

/**
 * Resolves a stable column identifier from either `id` or `accessorKey`.
 *
 * @param col - Candidate table column.
 *
 * @returns Stable identifier or `null` when unavailable.
 */
// @terra-test-source docs.datatable.columns.get-col-id
export const getColId = (col: TableCol): string | null => {
  if (typeof col.id === 'string') return col.id;
  return getAccessorKey(col);
};

/*//////////////////////////////////////////////////
FUNCTIONS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the exported column builder as a stable module API for table composition.
/**
 * Builds the visible table columns from explicit columns, view config, and schema fields.
 *
 * @param custom - Explicit columns supplied by the table configuration.
 * @param data - Records used by generated cell accessors.
 * @param fields - Schema attributes available to the current table view.
 * @param handleUpdate - Optional callback for editing a cell value.
 * @param loading - Whether records are still loading.
 * @param opts - Display and editing options passed to field controls.
 * @param slots - Custom cell renderers keyed by schema field name.
 * @param view - Persisted view configuration that determines field order.
 *
 * @returns Ordered React Table columns.
 */
// @terra-test-source docs.datatable.columns.create-cols
export function createCols({
  custom,
  data,
  fields,
  handleUpdate,
  loading,
  options: opts,
  slots,
  view,
}: CreateColsProps): TableCol[] {
  if (loading && !data.length) return [];
  // @terra-test-source docs.datatable.columns.position-end
  const atEnd = (col: TableCol): boolean =>
    typeof col.meta === 'object' &&
    col.meta !== null &&
    'position' in col.meta &&
    (col.meta as { position?: string }).position === 'end';

  // VIEW ORDER
  // Apply configured groups first, then add any remaining visible schema fields.

  const visible: string[] = Array.from(
    new Set(
      coerceViewCfg(view).groups.flatMap(
        // @terra-test-source docs.datatable.columns.view-groups
        (g): string[] =>
          g.fields
            .map(
              // @terra-test-source docs.datatable.columns.trim-view-fields
              (f): string => f.trim(),
            )
            .filter(Boolean),
      ),
    ),
  );
  const active: boolean = visible.length > 0;
  const index = active
    ? new Map<string, number>(
        visible.map(
          // @terra-test-source docs.datatable.columns.view-index
          (f, p): [string, number] => [f, p],
        ),
      )
    : new Map<string, number>();
  const ordered: (SchemaAttr & { name: string })[] = active
    ? (visible
        .map(
          // @terra-test-source docs.datatable.columns.resolve-view-field
          (n): SchemaAttr | undefined =>
            fields.find(
              // @terra-test-source docs.datatable.columns.match-view-field
              (a): boolean => isNamed(a) && a.name === n,
            ),
        )
        .filter(Boolean) as (SchemaAttr & { name: string })[])
    : fields.filter(
        // @terra-test-source docs.datatable.columns.visible-schema-fields
        (a): a is SchemaAttr & { name: string } => isNamed(a) && !a.hidden,
      );
  const seen: Set<string> = new Set(
    custom.map(getColId).filter(
      // @terra-test-source docs.datatable.columns.custom-column-ids
      (i): i is string => typeof i === 'string' && i.length > 0,
    ),
  );

  return [
    ...custom.filter(
      // @terra-test-source docs.datatable.columns.custom-start-columns
      (c) => !atEnd(c),
    ),
    ...ordered.reduce(
      // @terra-test-source docs.datatable.columns.append-schema-fields
      (g: TableCol[], a: SchemaAttr & { name: string }): TableCol[] => {
        if (seen.has(a.name) || (!(active && index.has(a.name)) && a.hidden)) return g;

        if (a.name.includes('.')) {
          const group: string = a.name.split('.')[0] ?? a.name;
          if (seen.has(group)) return g;
          seen.add(group);

          // NESTED FIELD GROUP
          // Collapse nested schema members into one dialog column.

          const members: (SchemaAttr & { name: string })[] = ordered
            .filter(
              // @terra-test-source docs.datatable.columns.nested-members
              (f): boolean => f.name.startsWith(`${group}.`) && (!f.hidden || index.has(f.name)),
            )
            .sort(
              // @terra-test-source docs.datatable.columns.nested-member-order
              (f, s): number =>
                active ? (index.get(f.name) ?? 1000) - (index.get(s.name) ?? 1000) : 0,
            );
          const groupField = fields.find(
            // @terra-test-source docs.datatable.columns.parent-field
            (f): f is SchemaAttr & { name: string } => isNamed(f) && f.name === group,
          );
          const preview = resPreviewField(members, group);

          return members.length
            ? [
                ...g,
                {
                  id: group,
                  header: groupField ? fieldLabel(groupField) : group,
                  // @terra-test-source docs.datatable.columns.nested-accessor
                  accessorFn: (row: DataRecord): unknown => get(row, preview?.name ?? group),
                  // @terra-test-source docs.datatable.columns.nested-cell
                  cell: ({
                    row,
                    column: col,
                  }: CellContext<DataRecord, unknown>): JSX.Element | null => {
                    return col.id ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            className="size-full justify-start truncate rounded-none px-1 py-0 text-xs font-normal"
                          >
                            {preview ? res(get(row.original, preview.name), preview) : ''}
                          </Button>
                        </DialogTrigger>
                        <DialogContent size="xl">
                          <DialogHeader>
                            <DialogTitle>{col.id}</DialogTitle>
                          </DialogHeader>

                          <div className="grid grid-cols-3 gap-6 pt-4">
                            {members.map(
                              // @terra-test-source docs.datatable.columns.nested-member-cell
                              (f): JSX.Element => (
                                <div key={f.name} className="col-span-3">
                                  {slots[f.name] ? (
                                    slots[f.name]!(row.original)
                                  ) : (
                                    <div className="contents">
                                      <div className="pt-2 font-medium capitalize text-primary-11">
                                        {f.name.split('.')[1] ?? f.name}
                                      </div>
                                      <div className="col-span-2">
                                        <Field
                                          value={get(row.original, f.name)}
                                          attribute={f}
                                          record={row.original}
                                          options={opts}
                                          {...(handleUpdate
                                            ? {
                                                // @terra-test-source docs.datatable.columns.nested-field-update
                                                update: (val: unknown): void =>
                                                  handleUpdate(
                                                    toStr(row.original._id),
                                                    f.name,
                                                    val,
                                                  ),
                                              }
                                            : {})}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ),
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                    ) : null;
                  },
                },
              ]
            : g;
        }

        seen.add(a.name);

        return [
          ...g,
          {
            id: a.name,
            accessorKey: a.name,
            header: fieldLabel(a),
            cell: Cell,
            meta: a,
          },
        ];
      },
      [],
    ),
    ...custom.filter(atEnd),
  ];
}
