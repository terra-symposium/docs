/**
 * tests/harnesses/DataTableFilterHarness.tsx
 * Mounts the filter component with explicit values for suggestion scenarios.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useStore } from '@nanostores/react';
import { $filters } from '../../src/components/datatable/core/utils.js';

// COMPONENTS
import { Button } from '@terra-symposium/styling/ui';
import { Filter } from '../../src/components/datatable/features/filter.js';

// DATA
import { HARNESS_PAGE_CLASS } from './layout-classes.js';

// TYPES
import type { JSX } from 'react';
import type { DataRecord, SchemaAttr } from '../../src/components/datatable/core/types.js';

// hygiene-ignore single-use -- Keep one stable record array for the mounted filter; rebuilding it each render can retrigger suggestion effects.
const data: DataRecord[] = [
  { _id: 'a', name: 'Ada Lovelace', nickname: 'Ada', score: 36, active: true },
  { _id: 'b', name: 'Grace Hopper', nickname: 'Grace', score: 85, active: false },
];

// hygiene-ignore single-use -- Keep the schema reference stable while filter-store updates cause the harness to rerender.
const schema: SchemaAttr[] = [
  { name: 'name', type: 'text', options: ['Ada Lovelace', 'Grace Hopper'] },
  { name: 'nickname', type: 'text', options: ['Ada', 'Grace'] },
  { name: 'score', type: 'number' },
  { name: 'active', type: 'boolean' },
];

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Mounts the real table filter with deterministic field types and query-store controls.
 *
 * @return A browser fixture for filter suggestions and query updates.
 */
export default function DataTableFilterHarness(): JSX.Element {
  // hygiene-ignore single-use -- Keep the useStore subscription unconditional at the component top level.
  const query = useStore($filters).query ?? '';

  return (
    <main className={HARNESS_PAGE_CLASS}>
      <h1 className="mb-4 text-xl font-semibold">DataTable filter fixture</h1>
      <Filter data={data} schema={schema} />
      <output aria-label="Filter query">{query}</output>
      <Button variant="gray-outline" type="button" onClick={() => $filters.setKey('query', '')}>
        Reset filter store
      </Button>
    </main>
  );
}
