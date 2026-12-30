/**
 * src/site/src/components/DocsSiteSearch.tsx
 * Provides client-side search over the generated Docs navigation and page index.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEffect, useMemo, useState } from 'react';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';
import { CmdDialog, CmdEmpty, CmdGroup, CmdInput, CmdItem, CmdList } from '@terra-symposium/styling/ui';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Search-index fields consumed by the Docs search ranking and result link renderer.
 */
type SearchDoc = {
  title: string;
  description: string;
  href: string;
  text: string;
};

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const S_REGEX = HygieneRegex.REGEX_S_REGEX_2();

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// @terra-test-source docs.site.search.component
/**
 * Provides a keyboard-accessible dialog for searching the generated Docs index.
 *
 * @param base - Public base path used to fetch the site's search index.
 * @param indexUrl - Optional authenticated hosted search index endpoint.
 *
 * @return Search controls, loading and error states, and links to matching pages.
 */
export function DocsSiteSearch({ base = '/', indexUrl }: { base?: string; indexUrl?: string }) {
  const [query, setQuery] = useState('');
  const [docs, setDocs] = useState<SearchDoc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState(false);
  const normBase = base.endsWith('/') ? base : `${base}/`;
  /**
   * Opens the dialog and moves keyboard focus to the search field.
   *
   * @return Nothing; the callback updates dialog state and browser focus.
   */
  // @terra-test-source docs.site.search.open
  const open = () => {
    setOpened(true);
  };
  useEffect(
    // @terra-test-source docs.site.search.listener-effect
    () => {
      /**
       * Opens search in response to the Docs site's custom search event.
       *
       * @return Nothing; the callback delegates to the dialog opener.
       */
      // @terra-test-source docs.site.search.event-handler
      const onOpenSearch = () => open();
      /**
       * Opens search for the supported keyboard shortcuts outside form controls.
       *
       * @param event Keyboard event dispatched by the document.
       *
       * @return Nothing; a matching shortcut is prevented and opens the dialog.
       */
      // @terra-test-source docs.site.search.keyboard-handler
      const onKeyDown = (event: KeyboardEvent) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          open();
        } else if (event.key === '/' && !/input|textarea|select/i.test((event.target as HTMLElement)?.tagName ?? '')) {
          event.preventDefault();
          open();
        }
      };
      window.addEventListener('docs:open-search', onOpenSearch);
      document.addEventListener('keydown', onKeyDown);
      return (
        // @terra-test-source docs.site.search.listener-cleanup
        () => {
          window.removeEventListener('docs:open-search', onOpenSearch);
          document.removeEventListener('keydown', onKeyDown);
        }
      );
    },
    [],
  );
  useEffect(
    // @terra-test-source docs.site.search.fetch-effect
    () => {
      if (!opened || loaded) return;
      const controller = new AbortController();
      fetch(indexUrl ?? `${normBase}_docs/search-index.json`, { credentials: 'same-origin', cache: indexUrl ? 'no-store' : 'default', signal: controller.signal })
        .then(
          // @terra-test-source docs.site.search.fetch-response
          (res) => {
            if (!res.ok) throw new Error(`Search index returned ${res.status}`);
            return res.json() as Promise<SearchDoc[]>;
          },
        )
        .then(
          // @terra-test-source docs.site.search.fetch-data
          (data) => {
            if (!controller.signal.aborted) {
              setDocs(data);
              setLoaded(true);
            }
          },
        )
        .catch(
          // @terra-test-source docs.site.search.fetch-error
          () => {
            if (!controller.signal.aborted) setFailed(true);
          },
        );
      return controller.abort.bind(controller);
    },
    [loaded, normBase, indexUrl, opened],
  );
  const results = useMemo(
    // @terra-test-source docs.site.search.rank-results
    () => {
      const terms = query.toLowerCase().trim().split(S_REGEX).filter(Boolean);
      if (!terms.length) return [];
      return docs
        .map(
          // @terra-test-source docs.site.search.rank-map
          (doc) => {
            const title = doc.title.toLowerCase();
            return {
              document: doc,
              score:
                terms.filter(
                  // @terra-test-source docs.site.search.rank-match
                  (t) => title.includes(t) || `${doc.description} ${doc.text}`.toLowerCase().includes(t),
                ).length *
                  10 +
                terms.filter(
                  // @terra-test-source docs.site.search.title-match
                  (t) => title.includes(t),
                ).length *
                  5,
            };
          },
        )
        .filter(
          // @terra-test-source docs.site.search.rank-filter
          (r) => r.score > 0,
        )
        .sort(
          // @terra-test-source docs.site.search.rank-sort
          (l, r) => r.score - l.score || l.document.title.localeCompare(r.document.title),
        )
        .slice(0, 10)
        .map(
          // @terra-test-source docs.site.search.excerpt-map
          ({ document: doc, score: s }) => {
            const normText = doc.text.replace(HygieneRegex.REGEX_S_G_REGEX(), ' ').trim();
            const start = Math.max(0, normText.toLowerCase().indexOf((query.trim().split(S_REGEX)[0] ?? query).toLowerCase()) - 72);
            const end = Math.min(normText.length, start + 190);
            return {
              document: doc,
              score: s,
              excerpt: `${start > 0 ? '…' : ''}${normText.slice(start, end)}${end < normText.length ? '…' : ''}`,
            };
          },
        );
    },
    [docs, query],
  );
  return (
    <CmdDialog
      open={opened}
      modal={false}
      onOpenChange={
        // @terra-test-source docs.site.search.dialog-state
        (n) => {
          setOpened(n);
          if (!n) {
            setQuery('');
            if (indexUrl) {
              setDocs([]);
              setLoaded(false);
              setFailed(false);
            }
          }
        }
      }
      size="lg"
      className="max-w-2xl"
      aria-label="Search documentation"
    >
      <CmdInput autoFocus value={query} onValueChange={setQuery} placeholder="Search documentation…" />
      <CmdList className="max-h-[min(60vh,32rem)] p-2">
        {failed ? <CmdEmpty>Search is unavailable right now.</CmdEmpty> : null}
        {!loaded && !failed ? <CmdEmpty>Loading search…</CmdEmpty> : null}
        {loaded && query.trim() && results.length === 0 ? <CmdEmpty>No matching pages.</CmdEmpty> : null}
        {results.length > 0 ? (
          <CmdGroup>
            {results.map(
              // @terra-test-source docs.site.search.render-result
              ({ document: d, excerpt: e }) => (
                <CmdItem
                  key={d.href}
                  // This component already filters and ranks the results above. Keep cmdk's secondary value small instead of rescoring each full page body on every keystroke.
                  value={`${query} ${d.title}`}
                  onSelect={
                    // @terra-test-source docs.site.search.navigate
                    () => {
                      window.location.assign(d.href);
                      setOpened(false);
                    }
                  }
                  className="items-start py-3"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <strong>{d.title}</strong>
                    {d.description ? <span className="text-sm text-primary-11">{d.description}</span> : null}
                    <small className="line-clamp-2 text-xs text-primary-10">{e}</small>
                  </span>
                </CmdItem>
              ),
            )}
          </CmdGroup>
        ) : null}
      </CmdList>
    </CmdDialog>
  );
}
