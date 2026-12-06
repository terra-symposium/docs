/**
 * tests/harnesses/DataTableFilterHarness.tsx
 * Mounts the filter component with explicit values for suggestion scenarios.
 */

import { useStore } from '@nanostores/react';
import { type JSX } from 'react';
import { Filter } from '../../src/components/datatable/features/filter.js';
import { $filters } from '../../src/components/datatable/core/utils.js';
import type { DataRecord, SchemaAttr } from '../../src/components/datatable/core/types.js';

const data: DataRecord[] = [
  { _id: 'a', name: 'Ada Lovelace', nickname: 'Ada', score: 36, active: true },
  { _id: 'b', name: 'Grace Hopper', nickname: 'Grace', score: 85, active: false },
];

const schema: SchemaAttr[] = [
  { name: 'name', type: 'text', options: ['Ada Lovelace', 'Grace Hopper'] },
  { name: 'nickname', type: 'text', options: ['Ada', 'Grace'] },
  { name: 'score', type: 'number' },
  { name: 'active', type: 'boolean' },
];

export default function DataTableFilterHarness(): JSX.Element {
  const query = useStore($filters).query ?? '';

  return (
    <main className="theme-scope mx-auto min-h-svh max-w-5xl p-6">
      <h1 className="mb-4 text-xl font-semibold">DataTable filter fixture</h1>
      <Filter data={data} schema={schema} />
      <output aria-label="Filter query">{query}</output>
      <button type="button" onClick={() => $filters.setKey('query', '')}>
        Reset filter store
      </button>
    </main>
  );
}
