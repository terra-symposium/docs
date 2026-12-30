/**
 * src/site/src/components/BlockCatalog.tsx
 * Searchable Docs block cards generated from source TSDoc.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import blockApi from '../../../../dist/cache/blocks-api.json';

// COMPONENTS
import * as React from 'react';
import { Card, CardHeader, CardTitle, Input, Label } from '@terra-symposium/styling/ui';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

export const BLOCKS_SLUG = '1-developer/1-components/2-blocks';
const BLOCK_ROUTES = Object.fromEntries(
  [
    'accordions',
    'callouts',
    'code',
    'custom-blocks',
    'data-table',
    'embeds',
    'guidance',
    'headings',
    'images',
    'links',
    'lists',
    'math',
    'nodes',
    'prose',
    'quizzes',
    'quotes',
    'raw',
    'tables',
    'tabs',
    'typescript-references',
    'prose-inheritance',
  ].map((s, i) => [s, `${String(i).padStart(2, '0')}-${s}`]),
);
const BLOCK_TITLES: Record<string, string> = { 'prose-inheritance': 'Prose inheritance' };
const GRID_CLASS = 'grid gap-3';
const LIST_CLASS = 'grid gap-2 p-0 sm:grid-cols-2';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders source-generated links to each documented block slug.
 * @return Searchable block reference cards.
 */
export function BlockCatalog(): React.JSX.Element {
  const [query, setQuery] = React.useState('');
  const normQuery = query.trim().toLowerCase();
  const base = import.meta.env.BASE_URL;
  const visibleGroups = (
    [
      { title: 'Markdown', slugs: ['prose', 'prose-inheritance', 'headings', 'lists', 'quotes', 'links', 'raw'] },
      { title: 'Content', slugs: ['tables', 'callouts', 'code', 'images', 'embeds', 'math', 'nodes'] },
      { title: 'Data', slugs: ['data-table'] },
      { title: 'Interactive', slugs: ['quizzes', 'tabs', 'accordions'] },
      { title: 'Extensions', slugs: ['custom-blocks', 'typescript-references', 'guidance'] },
    ] as const
  )
    .map(({ title: t, slugs: s }) => ({
      title: t,
      matches: s.flatMap((s) => {
        const entry = blockApi[s as keyof typeof blockApi];
        const blockTitle = entry && 'title' in entry && typeof entry.title === 'string' ? entry.title : (BLOCK_TITLES[s] ?? 'DataTable');
        return (entry ? `${s} ${blockTitle} ${entry.useWhen} ${entry.symbol}` : `${s} editable data records schema persistence`).toLowerCase().includes(normQuery)
          ? [{ slug: s, title: blockTitle }]
          : [];
      }),
    }))
    .filter(({ matches: m }) => m.length > 0);

  return (
    <div className="grid gap-8">
      <div className="grid max-w-md gap-2">
        <Label htmlFor="block-search">Search blocks</Label>
        <Input id="block-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or purpose" />
      </div>
      {visibleGroups.map(({ title: t, matches: m }) => (
        <section key={t} className={GRID_CLASS}>
          <h3>{t}</h3>
          <ul className={LIST_CLASS} style={{ listStyle: 'none' }}>
            {m.map(({ slug: s, title: b }) => (
              <li key={s} className="min-w-0" style={{ listStyle: 'none' }}>
                <Card size="sm" href={`${base}${BLOCKS_SLUG}/${BLOCK_ROUTES[s]}/`} style={{ textDecoration: 'none' }}>
                  <CardHeader>
                    <CardTitle className="!my-0">{b}</CardTitle>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {visibleGroups.length === 0 && <p>No blocks match your search.</p>}
    </div>
  );
}
