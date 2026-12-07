/**
 * src/components/docs/blocks/ts-docs.tsx
 * TypeScript Docs renderer and scope selector.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { cn, logErr } from '../../../lib/runtime/runtime.js';
import { actions } from '../../../lib/runtime/action-proxy.js';
import { useEffect, useMemo, useState } from 'react';

// COMPONENTS
import {
  AlertError,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SearchEmpty,
} from '@terra-symposium/styling/ui';
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import React from 'react';
import {
  Checkmark,
  ChevronDown,
  ChevronRight,
  Close,
  Doc,
  Folder,
  Search,
} from '@carbon/icons-react';
import { Editor } from './shared.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../lib/docs/layout-classes.js';

// TYPES
import type { Content, DocsBlock, TsDocsItem } from '../../../lib/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Loads and renders TypeScript documentation for a selected scope.
 *
 * @param scope Package or symbol scope whose TypeScript reference entries should be loaded.
 * @param className Additional class applied to the rendered reference panel.
 *
 * @return The API reference panel, or `null` when no scope is selected.
 */
function TsDocsRenderer({
  scope,
  className,
}: {
  scope?: string;
  className?: string;
}): React.JSX.Element | null {
  const [items, setItems] = useState<TsDocsItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!scope) return;
    let a = true;
    actions.read
      .tsdocs({ scope })
      .then(
        async ({
          data: d,
          error: e,
        }: {
          data?: { docs?: Array<{ slug: string; title: string; body: string }> } | null;
          error?: unknown;
        }) => {
          if (e || !d?.docs) throw e || new Error('Failed to fetch tsdocs');
          const docs: TsDocsItem[] = [];
          for (const entry of d.docs) {
            const { data: body, error: bodyErr } = await actions.read.source.body({
              source: entry.body,
            });
            if (bodyErr || !body) throw bodyErr || new Error(`Failed to parse ${entry.slug}`);
            docs.push({ slug: entry.slug, title: entry.title, body });
          }
          if (a) setItems(docs);
        },
      )
      .catch((e: unknown) => {
        if (a) setErr(e instanceof Error ? e.message : 'Failed to fetch tsdocs');
      });
    return () => {
      a = false;
    };
  }, [scope]);
  if (!scope) return null;
  if (err)
    return (
      <ErrBoundary name="TsDocsRenderer">
        <AlertError title="TsDocs Error" description={err} />
      </ErrBoundary>
    );
  if (!items)
    return (
      <ErrBoundary name="TsDocsRenderer">
        <div
          className="h-24 w-full animate-pulse rounded-sm bg-primary-3"
          data-docs-block-skeleton
        />
      </ErrBoundary>
    );
  if (items.length === 0)
    return (
      <ErrBoundary name="TsDocsRenderer">
        <Empty>
          No tsdocs found for <code>{scope}</code>.
        </Empty>
      </ErrBoundary>
    );
  return (
    <ErrBoundary name="TsDocsRenderer">
      <div className={cn('tsdocs-wrapper max-w-none space-y-10', className)}>
        {items.length > 1 && (
          <nav aria-label="TSDocs contents">
            <ul className={DOCS_LAYOUT_CLASSES.resetList}>
              {items.map((d) => (
                <li key={d.slug}>
                  <a
                    href={`#${d.slug.replaceAll('/', '-')}`}
                    className="text-primary-9 hover:underline"
                  >
                    {d.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {items.map((d) => (
          <section key={d.slug} id={d.slug.replaceAll('/', '-')}>
            {items.length > 1 && <h2>{d.title}</h2>}
            <Editor content={d.body as unknown as Content} docsAttachments={[]} nested readOnly />
          </section>
        ))}
      </div>
    </ErrBoundary>
  );
}

/**
 * Selects the TypeScript API scope whose entries the reference renderer loads and displays.
 *
 * @param block TypeScript Docs block selecting the API scope to display.
 *
 * @return The selected API reference, or `null` when the block has no scope.
 *
 * @docsId typescript-docs
 * @docsUseWhen Readers need API details after they understand the task the API supports.
 * @docsConstraint Use an API scope the host serves.
 * @docsConstraint Explain the task and the API’s relevance before the generated reference.
 * @docsDo Name the API readers should inspect first.
 * @docsDo Confirm the selected scope exists at the published route.
 * @docsDont Use a short example for one trivial call.
 * @docsDont Do not use an empty or unavailable scope.
 * @docsTip Place the reference after its task explanation.
 * @docsRenderKind tsdocs
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-typescript.png | Docs Insert content menu with TypeScript docs highlighted
 * @docsInsertionStep Choose + Insert content → TypeScript docs.
 * @docsInsertionStep Choose a scope the host serves and publish it at the documented route.
 * @docsInsertionStep Preview the generated reference and verify the API scope resolves.
 * @docsSyntax
 * ```mdx
 * ## Component API
 *
 * Use this reference to check the props after reading the edit-and-save flow.
 *
 * <TsDocs scope="@terra-symposium/docs" />
 * ```
 * @docsRenderedExample
 * ## Component API
 *
 * Use this reference to check the props after reading the edit-and-save flow.
 */
export function TsDocs({ block }: { block: DocsBlock<'tsDocs'> }): React.JSX.Element | null {
  return (
    <ErrBoundary name="TsDocs">
      <TsDocsRenderer {...(block.scope === undefined ? {} : { scope: block.scope })} />
    </ErrBoundary>
  );
}

Object.assign(TsDocsRenderer, { displayName: 'TsDocsRenderer' });

Object.assign(TsDocs, { displayName: 'TsDocs' });

/**
 * Lets the user select one or more published TypeDoc scopes.
 *
 * @param val Currently selected scope path, or selected paths in multiple mode.
 * @param onChange Receives the newly selected path or path list.
 * @param className Additional classes applied to the selector trigger or inline surface.
 * @param variant Chooses a dialog-based selector or an inline tree.
 * @param multiple Allows selecting a set of TypeDoc scopes.
 *
 * @return The TypeDoc selector populated from the host's available paths.
 *
 * @remarks Scope data is loaded through the host `tsdocs` action and filtered locally as the user types.
 */
export function TsDocsSelect({
  value: val,
  onChange,
  className,
  id,
  ariaLabel,
  variant = 'dialog',
  multiple = false,
}: {
  value?: string | string[];
  onChange: (val: string | string[]) => void;
  className?: string;
  id?: string;
  ariaLabel?: string;
  variant?: 'dialog' | 'inline';
  multiple?: boolean;
}): React.JSX.Element {
  // STATES
  const [scopes, setScopes] = useState<{ path: string; type: 'folder' | 'file' }[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  // EFFECTS
  useEffect(() => {
    let a = true;
    actions.read
      .tsdocs({})
      .then(
        ({
          data: d,
          error: err,
        }: {
          data?: { scopes?: typeof scopes } | null;
          error?: unknown;
        }) => {
          if (err) throw err;
          if (a && d?.scopes) setScopes(d.scopes);
        },
      )
      .catch((e: unknown) => {
        logErr('TsDocsSelect', 'Failed to fetch scopes', e);
      })
      .finally(() => {
        if (a) setLoading(false);
      });
    return () => {
      a = false;
    };
  }, []);
  const selSet = useMemo(
    () =>
      // prettier-ignore
      new Set<string>(
        multiple
          ? Array.isArray(val) ? val : val ? [val] : []
          : val && typeof val === 'string' ? [val] : [],
      ),
    [val, multiple],
  );
  const visibleScopes = useMemo(() => {
    if (!search.trim())
      return scopes.filter((s) => {
        const parts = s.path.split('/');
        parts.pop();
        let cur = '';
        for (const p of parts) {
          cur = cur ? `${cur}/${p}` : p;
          if (!expanded.has(cur)) return false;
        }
        return true;
      });
    return scopes.filter((s) => s.path.toLowerCase().includes(search.toLowerCase()));
  }, [scopes, expanded, search]);

  // RENDER HELPERS
  /**
   * Renders the TypeDoc scope tree.
   *
   * @return The scope tree.
   */
  const renderTree = (): React.JSX.Element => (
    <div className="flex flex-col gap-0.5">
      {visibleScopes.map((s) => {
        const isFolder = s.type === 'folder',
          isSearching = !!search.trim(),
          depth = isSearching ? 0 : s.path.split('/').length - 1;
        const isExpanded = expanded.has(s.path),
          isSel = selSet.has(s.path);
        return (
          <div key={s.path} className="flex w-full items-center">
            <div style={{ width: `${depth * 1.25}rem` }} className="shrink-0" />
            {!isSearching && (
              <Button
                variant="ghost"
                aria-label={
                  isExpanded
                    ? `Collapse ${s.path.split('/').pop() ?? 'folder'}`
                    : `Expand ${s.path.split('/').pop() ?? 'folder'}`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((p) => {
                    const n = new Set(p);
                    if (n.has(s.path)) n.delete(s.path);
                    else n.add(s.path);
                    return n;
                  });
                }}
                className={cn(
                  'flex size-6 shrink-0 rounded text-primary-10 hover:bg-primary-3 hover:text-primary-12',
                  !isFolder && 'invisible',
                )}
              >
                {isFolder &&
                  (isExpanded ? (
                    <ChevronDown aria-hidden="true" />
                  ) : (
                    <ChevronRight aria-hidden="true" />
                  ))}
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                if (multiple) {
                  const n = new Set(selSet);
                  if (n.has(s.path)) n.delete(s.path);
                  else n.add(s.path);
                  onChange(Array.from(n));
                } else {
                  onChange(s.path);
                  setDialogOpen(false);
                }
              }}
              className={cn(
                'flex w-full min-w-0 flex-1 px-2 py-1.5 text-left hover:bg-primary-3',
                isSel ? 'bg-primary-4 font-medium text-primary-12' : 'text-primary-11',
                isSearching && 'ml-1',
              )}
            >
              {isFolder ? (
                <Folder className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Doc className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">
                {isSearching ? s.path : s.path.split('/').pop()}
              </span>
              {multiple && isSel && (
                <Checkmark className="size-4 shrink-0 text-primary-12" aria-hidden="true" />
              )}
            </Button>
          </div>
        );
      })}
      {scopes.length === 0 && !loading && <Empty variant="padded">No TypeDoc entries found.</Empty>}
      {scopes.length > 0 && visibleScopes.length === 0 && <SearchEmpty query={search} />}
    </div>
  );
  const TriggerDiv = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    (p, r) => (
      <div
        ref={r}
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={dialogOpen}
        aria-label="Select TSDocs scope"
        onKeyDown={(e) => {
          p.onKeyDown?.(e);
          if (!e.defaultPrevented && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            p.onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
          }
        }}
        {...p}
        className={cn(
          'flex min-h-9 w-full cursor-pointer items-center justify-start rounded-md border border-primary-6 bg-transparent px-3 py-2 text-xs shadow-sm transition-colors hover:bg-primary-3 focus:outline-none focus:ring-1 focus:ring-ring',
          multiple && selSet.size > 0 ? 'h-auto flex-wrap gap-1.5' : '',
          p.className,
        )}
      >
        {loading ? (
          <span className="text-primary-11">Loading scopes...</span>
        ) : selSet.size > 0 ? (
          Array.from(selSet).map((s) => (
            <span
              key={s}
              className="flex cursor-default items-center gap-1 rounded bg-primary-5 px-1.5 py-0.5 text-[10px] font-medium text-primary-12"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              {s.split('/').pop()}
              <Button
                variant="ghost"
                aria-label={`Remove ${s.split('/').pop() ?? s}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (multiple) {
                    const n = new Set(selSet);
                    n.delete(s);
                    onChange(Array.from(n));
                  } else onChange('');
                }}
              >
                <Close className="size-2.5" aria-hidden="true" />
              </Button>
            </span>
          ))
        ) : (
          <span className="text-primary-11">Select scope...</span>
        )}
      </div>
    ),
  );
  TriggerDiv.displayName = 'TriggerDiv';

  // RENDER
  if (variant === 'inline')
    return (
      <ErrBoundary name="TsDocsSelect">
        <Popover
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o);
            if (!o) setSearch('');
          }}
        >
          <PopoverTrigger asChild>
            <TriggerDiv
              id={id}
              aria-label={ariaLabel ?? 'Select TSDocs scope'}
              className={className}
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[var(--radix-popover-trigger-width)] p-0"
            style={{ width: 'var(--radix-popover-trigger-width)' }}
          >
            <div className="border-b border-primary-6 p-1">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-9"
                  aria-hidden="true"
                />
                <Input
                  autoFocus
                  placeholder="Search scopes..."
                  aria-label="Search scopes"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                  className="h-8 border-none bg-transparent pl-9 text-xs shadow-none focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="max-h-60 flex-1 overflow-y-auto p-1">{renderTree()}</div>
          </PopoverContent>
        </Popover>
      </ErrBoundary>
    );
  return (
    <ErrBoundary name="TsDocsSelect">
      <div className={cn('w-full', className)}>
        <TriggerDiv
          onClick={() => {
            setDialogOpen(true);
          }}
        />
        <Dialog
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o);
            if (!o) setSearch('');
          }}
        >
          <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Select TSDocs Scope</DialogTitle>
              <DialogDescription>Choose a specific file or an entire directory.</DialogDescription>
            </DialogHeader>
            <div className="px-1 pb-2">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-9"
                  aria-hidden="true"
                />
                <Input
                  autoFocus
                  placeholder="Search folders and files..."
                  aria-label="Search folders and files"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                  className="pl-9 focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-1 pb-4">{renderTree()}</div>
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  setDialogOpen(false);
                }}
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ErrBoundary>
  );
}
