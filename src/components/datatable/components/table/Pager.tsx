import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/components/table/Pager.tsx
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
// prettier-ignore
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, } from '@terra-symposium/styling/ui';
import { cn } from '@terra-symposium/styling/ui';
import { useMemo } from 'react';
// types
import type { DataTablePagerProps } from '../../core/types.js';

/*//////////////////////////////////////////////////
COMPONENT
//////////////////////////////////////////////////*/

/**
 * Renders pagination controls for the DataTable.
 *
 * @param props - Component properties.
 * @returns Pagination element when multiple pages exist, otherwise `null`.
 */
export function Pager({ pager }: { pager: DataTablePagerProps }): JSX.Element | null {
  const { state, change, total } = pager;

  // COUNT PAGES
  const pages = useMemo(
    () =>
      [1, total, ...Array.from({ length: 3 }, (_, index) => state.pageIndex + index + 1)]
        .filter((page, index, list) => page > 0 && page <= total && list.indexOf(page) === index)
        .sort((a, b) => a - b)
        .reduce<(number | string)[]>((list, page) => {
          const last = list.at(-1);
          if (typeof last === 'number' && page - last > 1) list.push('...');
          list.push(page);
          return list;
        }, []),
    [state.pageIndex, total],
  );

  // VALIDATE
  if (total <= 1) return null;

  // RENDER
  return (
    <Pagination>
      <PaginationContent>
        {/* prev */}
        <PaginationItem>
          <PaginationPrevious
            onClick={() =>
              change((prev) => ({ ...prev, pageIndex: Math.max(0, prev.pageIndex - 1) }))
            }
            className={cn(state.pageIndex === 0 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
        {/* pages */}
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
        {/* next*/}
        <PaginationItem>
          <PaginationNext
            onClick={() =>
              change((prev) => ({
                ...prev,
                pageIndex: Math.min(total - 1, prev.pageIndex + 1),
              }))
            }
            className={cn(state.pageIndex >= total - 1 && 'pointer-events-none opacity-50')}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

export default Pager;
