import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/features/columns.tsx
 * Column generation for schema-driven data tables.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
// prettier-ignore
import { coerceViewConfig, fieldLabel, get, getAccessorKey, isNamed, resolve, resolvePreviewField, toStr } from '../core/utils.js';
// components
import { Cell, Field } from '../components/field/Inputs.js';
import { Button } from '@terra-symposium/styling/ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@terra-symposium/styling/ui';
// types
import type { DataRecord, DataTableProps, SchemaAttribute, TableColumn } from '../core/types.js';
import type { CellContext } from '@tanstack/react-table';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

type CreateColumnsProps = {
  custom: TableColumn[];
  data: DataRecord[];
  fields: SchemaAttribute[];
  handleUpdate?: ((id: string, column: string, value: unknown) => void) | undefined;
  loading?: boolean | undefined;
  options: NonNullable<DataTableProps['options']>;
  slots: NonNullable<DataTableProps['slots']>;
  view: unknown;
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// STABLE COLUMN IDS
// keep column identity logic central so ordering and visibility prune the same keys
/**
 * Resolves a stable column identifier from either `id` or `accessorKey`.
 *
 * @param column - Candidate table column.
 * @returns Stable identifier or `null` when unavailable.
 */
export const getColumnId = (column: TableColumn): string | null => {
  if (typeof column.id === 'string') return column.id;
  return getAccessorKey(column);
};

/*//////////////////////////////////////////////////
FUNCTIONS
//////////////////////////////////////////////////*/

/**
 * Builds the visible table columns from explicit columns, view config, and schema fields.
 *
 * @param props - Column generation inputs.
 * @returns Ordered React Table columns.
 */
export function createColumns({
  custom,
  data,
  fields,
  handleUpdate,
  loading,
  options,
  slots,
  view,
}: CreateColumnsProps): TableColumn[] {
  if (loading && !data.length) return [];
  const atEnd = (column: TableColumn): boolean =>
    typeof column.meta === 'object' &&
    column.meta !== null &&
    'position' in column.meta &&
    (column.meta as { position?: string }).position === 'end';

  // derive explicit field order from the current view before filling gaps from schema
  const visible: string[] = Array.from(
    new Set(
      coerceViewConfig(view).groups.flatMap((group): string[] =>
        group.fields.map((field): string => field.trim()).filter(Boolean),
      ),
    ),
  );
  const active: boolean = visible.length > 0;
  const index = active
    ? new Map<string, number>(visible.map((field, position): [string, number] => [field, position]))
    : new Map<string, number>();
  const ordered: (SchemaAttribute & { name: string })[] = active
    ? (visible
        .map((name): SchemaAttribute | undefined =>
          fields.find((attribute): boolean => isNamed(attribute) && attribute.name === name),
        )
        .filter(Boolean) as (SchemaAttribute & { name: string })[])
    : fields.filter(
        (attribute): attribute is SchemaAttribute & { name: string } =>
          isNamed(attribute) && !attribute.hidden,
      );
  const seen: Set<string> = new Set(
    custom.map(getColumnId).filter((id): id is string => typeof id === 'string' && id.length > 0),
  );

  return [
    ...custom.filter((column) => !atEnd(column)),
    ...ordered.reduce(
      (generated: TableColumn[], attribute: SchemaAttribute & { name: string }): TableColumn[] => {
        if (
          seen.has(attribute.name) ||
          (!(active && index.has(attribute.name)) && attribute.hidden)
        )
          return generated;

        if (attribute.name.includes('.')) {
          const group: string = attribute.name.split('.')[0] ?? attribute.name;
          if (seen.has(group)) return generated;
          seen.add(group);

          // collapse nested object fields into one dialog column when the schema groups them
          const members: (SchemaAttribute & { name: string })[] = ordered
            .filter(
              (field): boolean =>
                field.name.startsWith(`${group}.`) && (!field.hidden || index.has(field.name)),
            )
            .sort((first, second): number =>
              active ? (index.get(first.name) ?? 1000) - (index.get(second.name) ?? 1000) : 0,
            );
          const groupField = fields.find(
            (field): field is SchemaAttribute & { name: string } =>
              isNamed(field) && field.name === group,
          );
          const preview = resolvePreviewField(members, group);

          return members.length
            ? [
                ...generated,
                {
                  id: group,
                  header: groupField ? fieldLabel(groupField) : group,
                  accessorFn: (row: DataRecord): unknown => get(row, preview?.name ?? group),
                  cell: ({ row, column }: CellContext<DataRecord, unknown>): JSX.Element | null => {
                    return column.id ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            className="size-full justify-start truncate rounded-none px-1 py-0 text-xs font-normal"
                          >
                            {preview ? resolve(get(row.original, preview.name), preview) : ''}
                          </Button>
                        </DialogTrigger>
                        <DialogContent size="xl">
                          <DialogHeader>
                            <DialogTitle>{column.id}</DialogTitle>
                          </DialogHeader>

                          <div className="grid grid-cols-3 gap-6 pt-4">
                            {members.map((field): JSX.Element => (
                              <div key={field.name} className="col-span-3">
                                {slots[field.name] ? (
                                  slots[field.name]!(row.original)
                                ) : (
                                  <div className="contents">
                                    <div className="pt-2 font-medium capitalize text-primary-11">
                                      {field.name.split('.')[1] ?? field.name}
                                    </div>
                                    <div className="col-span-2">
                                      <Field
                                        value={get(row.original, field.name)}
                                        attribute={field}
                                        record={row.original}
                                        options={options}
                                        {...(handleUpdate
                                          ? {
                                              update: (value: unknown): void =>
                                                handleUpdate(
                                                  toStr(row.original._id),
                                                  field.name,
                                                  value,
                                                ),
                                            }
                                          : {})}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </DialogContent>
                      </Dialog>
                    ) : null;
                  },
                },
              ]
            : generated;
        }

        seen.add(attribute.name);

        return [
          ...generated,
          {
            id: attribute.name,
            accessorKey: attribute.name,
            header: fieldLabel(attribute),
            cell: Cell,
            meta: attribute,
          },
        ];
      },
      [],
    ),
    ...custom.filter(atEnd),
  ];
}
