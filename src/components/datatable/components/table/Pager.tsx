/**
 * src/components/datatable/components/table/Pager.tsx
 * Page navigation controls for the data table.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { cn } from '@terra-symposium/styling/ui';
import { useMemo } from 'react';

// COMPONENTS
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrev } from '@terra-symposium/styling/ui';

// TYPES
import type { JSX } from 'react';
import type { DataTablePagerProps } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the pager exported for the DataTable page composition.
/**
 * Renders pagination controls for the DataTable.
 *
 * @param pager - Current page state, page count, and state update callback.
 *
 * @returns Pagination element when multiple pages exist, otherwise `null`.
 */
// @terra-test-source docs.datatable.pager
export function Pager({ pager }: { pager: DataTablePagerProps }): JSX.Element | null {
  const { state, change, total } = pager;

  // COUNT PAGES
  // hygiene-ignore single-use -- Keep the compact page sequence named between pagination logic and rendering.
  const pages = useMemo(
    // @terra-test-source docs.datatable.pager.page-list
    () =>
      [
        1,
        total,
        ...Array.from(
          { length: 3 },
          // @terra-test-source docs.datatable.pager.nearby-page
          (_, i) => state.pageIndex + i + 1,
        ),
      ]
        .filter(
          // @terra-test-source docs.datatable.pager.valid-page
          (p, i, l) => p > 0 && p <= total && l.indexOf(p) === i,
        )
        .sort(
          // @terra-test-source docs.datatable.pager.sort-pages
          (a, b) => a - b,
        )
        .reduce<(number | string)[]>(
          // @terra-test-source docs.datatable.pager.add-ellipsis
          (l, p) => {
            const last = l.at(-1);
            if (typeof last === 'number' && p - last > 1) l.push('...');
            l.push(p);
            return l;
          },
          [],
        ),
    [state.pageIndex, total],
  );

  // VALIDATE
  if (total <= 1) return null;

  // RENDER
  return (
    <Pagination>
      <PaginationContent>
        {/* PREVIOUS */}
        <PaginationItem>
          <PaginationPrev
            onClick={
              // @terra-test-source docs.datatable.pager.previous
              () =>
                change(
                  // @terra-test-source docs.datatable.pager.previous-page
                  (prev) => ({ ...prev, pageIndex: Math.max(0, prev.pageIndex - 1) }),
                )
            }
            className={cn(state.pageIndex === 0 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
        {/* PAGES */}
        {pages.map(
          // @terra-test-source docs.datatable.pager.render-pages
          (p, i) =>
            typeof p === 'string' ? (
              <PaginationItem key={`ellipsis-${i}`} disabled aria-hidden>
                …
              </PaginationItem>
            ) : (
              <PaginationItem key={`page-${p}`}>
                <PaginationLink
                  isActive={state.pageIndex === p - 1}
                  onClick={
                    // @terra-test-source docs.datatable.pager.select-page
                    () =>
                      change(
                        // @terra-test-source docs.datatable.pager.page-index
                        (prev) => ({ ...prev, pageIndex: p - 1 }),
                      )
                  }
                >
                  {p}
                </PaginationLink>
              </PaginationItem>
            ),
        )}
        {/* NEXT */}
        <PaginationItem>
          <PaginationNext
            onClick={
              // @terra-test-source docs.datatable.pager.next
              () =>
                change(
                  // @terra-test-source docs.datatable.pager.next-page
                  (prev) => ({ ...prev, pageIndex: Math.min(total - 1, prev.pageIndex + 1) }),
                )
            }
            className={cn(state.pageIndex >= total - 1 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
