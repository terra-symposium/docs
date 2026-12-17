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

export const BLOCKS_SLUG = '1-developer/1-components/2-blocks';
type BlockSlug = keyof typeof blockApi;

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const GROUPS = [
  { title: 'Markdown', slugs: ['prose', 'prose-inheritance', 'headings', 'lists', 'quotes', 'links', 'raw'] },
  { title: 'Content', slugs: ['tables', 'callouts', 'code', 'images', 'embeds', 'math', 'nodes'] },
  { title: 'Data', slugs: ['data-table'] },
  { title: 'Interactive', slugs: ['quizzes', 'tabs', 'accordions'] },
  { title: 'Extensions', slugs: ['custom-blocks', 'typescript-references', 'guidance'] },
] as const;
const BLOCK_SLUGS = [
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
];
const BLOCK_ROUTES = Object.fromEntries(BLOCK_SLUGS.map((slug, index) => [slug, `${String(index).padStart(2, '0')}-${slug}`]));
const BLOCK_TITLES: Record<string, string> = { 'prose-inheritance': 'Prose inheritance' };
const GRID_CLASS = 'grid gap-3';
const LIST_CLASS = 'grid gap-2 p-0 sm:grid-cols-2';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/** Renders source-generated links to each documented block slug. */
export function BlockCatalog(): React.JSX.Element {
  const [query, setQuery] = React.useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const base = import.meta.env.BASE_URL;
  const hasMatches = GROUPS.some(({ slugs }) =>
    slugs.some((slug) => {
      const entry = blockApi[slug as BlockSlug];
      const searchable = entry ? `${slug} ${entry.title} ${entry.useWhen} ${entry.symbol}` : `${slug} editable data records schema persistence`;
      return searchable.toLowerCase().includes(normalizedQuery);
    }),
  );

  return (
    <div className="grid gap-8">
      <div className="grid max-w-md gap-2">
        <Label htmlFor="block-search">Search blocks</Label>
        <Input id="block-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or purpose" />
      </div>
      {GROUPS.map(({ title, slugs }) => {
        const matches = slugs
          .filter((slug) => {
            const entry = blockApi[slug as BlockSlug];
            const searchable = entry ? `${slug} ${entry.title} ${entry.useWhen} ${entry.symbol}` : `${slug} editable data records schema persistence`;
            return searchable.toLowerCase().includes(normalizedQuery);
          })
          .map((slug) => ({ slug, title: blockApi[slug as BlockSlug]?.title ?? BLOCK_TITLES[slug] ?? 'DataTable' }));
        return matches.length > 0 ? (
          <section key={title} className={GRID_CLASS}>
            <h3>{title}</h3>
            <ul className={LIST_CLASS} style={{ listStyle: 'none' }}>
              {matches.map(({ slug, title: blockTitle }) => (
                <li key={slug} className="min-w-0" style={{ listStyle: 'none' }}>
                  <Card size="sm" href={`${base}${BLOCKS_SLUG}/${BLOCK_ROUTES[slug]}/`} style={{ textDecoration: 'none' }}>
                    <CardHeader>
                      <CardTitle className="!my-0">{blockTitle}</CardTitle>
                    </CardHeader>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!hasMatches && <p>No blocks match your search.</p>}
    </div>
  );
}
