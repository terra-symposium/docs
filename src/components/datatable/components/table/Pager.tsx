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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrev,
} from '@terra-symposium/styling/ui';

// TYPES
import type { JSX } from 'react';
import type { DataTablePagerProps } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENT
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
    // @terra-test-source docs.datatable.pager.previous
    // @terra-test-source docs.datatable.pager.select-page
    // @terra-test-source docs.datatable.pager.next
    () =>
      [1, total, ...Array.from({ length: 3 }, (_, i) => state.pageIndex + i + 1)]
        .filter((p, i, l) => p > 0 && p <= total && l.indexOf(p) === i)
        .sort((a, b) => a - b)
        .reduce<(number | string)[]>((l, p) => {
          // @terra-test-source docs.datatable.pager.sort-pages
          // @terra-test-source docs.datatable.pager.add-ellipsis
          const last = l.at(-1);
          if (typeof last === 'number' && p - last > 1) l.push('...');
          l.push(p);
          return l;
        }, []),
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
            onClick={() =>
              change((prev) => ({ ...prev, pageIndex: Math.max(0, prev.pageIndex - 1) }))
            }
            className={cn(state.pageIndex === 0 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
        {/* PAGES */}
        {pages.map((p, i) =>
          typeof p === 'string' ? (
            <PaginationItem key={`ellipsis-${i}`} disabled aria-hidden>
              …
            </PaginationItem>
          ) : (
            <PaginationItem key={`page-${p}`}>
              <PaginationLink
                isActive={state.pageIndex === p - 1}
                onClick={() => change((prev) => ({ ...prev, pageIndex: p - 1 }))}
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        {/* NEXT */}
        <PaginationItem>
          <PaginationNext
            onClick={() =>
              change((prev) => ({ ...prev, pageIndex: Math.min(total - 1, prev.pageIndex + 1) }))
            }
            className={cn(state.pageIndex >= total - 1 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
