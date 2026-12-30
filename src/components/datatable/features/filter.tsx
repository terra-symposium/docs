/**
 * src/components/datatable/features/filter.tsx
 * Cmd-style filter input that builds structured queries with contextual suggestions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useStore } from '@nanostores/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { $filters, collectUniqueValues, parse, res } from '../core/utils.js';
import { cn } from '@terra-symposium/styling/ui';

// COMPONENTS
import { Cmd, CmdGroup, CmdInput, CmdItem, CmdList } from '@terra-symposium/styling/ui';

// DATA
import { FILTER_OPS as FILTER_OPS } from '../core/shared.js';

// TYPES
import type { JSX } from 'react';
import type { DataRecord, SchemaAttr } from '../core/types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the escaped operator list separate from its compiled query matcher.
const ESCAPED_OPS = [...FILTER_OPS, 'contains'].map(
  // @terra-test-source docs.datatable.filter.escaped-operators
  (o) => o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
);
// hygiene-ignore single-use -- Keep the compiled pattern named as the filter parser's operator boundary.
const OP_PATTERN = new RegExp(`^(${ESCAPED_OPS.join('|')})`, 'i');
const COMP_OPS = FILTER_OPS.filter(
  // @terra-test-source docs.datatable.filter.comparison-operator-list
  (o) => o.includes('>') || o.includes('<'),
);
// @terra-test-source docs.datatable.filter.comparison-operators
const WHITESPACE = /\s/;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// @terra-test-source docs.datatable.filter.component
// hygiene-ignore single-use -- Keep the filter as a named component boundary used by table views.
/**
 * Renders the interactive query builder for table filtering.
 *
 * @param data - Records used to derive field value suggestions.
 * @param schema - Field definitions used for query and operator suggestions.
 * @param className - Optional classes applied to the command container.
 *
 * @returns JSX fragment containing the filter input and suggestion list.
 */
export function Filter({ data, schema, className }: { data: DataRecord[]; schema: SchemaAttr[]; className?: string }): JSX.Element | null {
  // QUERY STATE
  // Start from the shared filter store before syncing later external changes.

  const storeQuery = useStore($filters).query ?? '';
  const [query, setQuery] = useState<string>(storeQuery);
  const [suggestions, setSuggestions] = useState<{ label: string; value: string }[]>([]);
  const [open, setOpen] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const blurTimer = useRef<number | undefined>(undefined);
  const blurGen = useRef(0);

  // Track field keys already present so suggestions do not duplicate them.

  const usedKeys = useMemo(
    // @terra-test-source docs.datatable.filter.used-keys
    () => {
      const tokens = parse(query);
      return new Set(
        [...tokens.and, ...tokens.or].map(
          // @terra-test-source docs.datatable.filter.normalize-used-key
          (t) => t.key.toLowerCase(),
        ),
      );
    },
    [query],
  );

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // CLIENT HYDRATION
  // Render the interactive command palette only after client hydration.

  useEffect(
    // @terra-test-source docs.datatable.filter.hydrate
    () => {
      setHydrated(true);
    },
    [],
  );

  // EXTERNAL STORE SYNC
  // Keep the input aligned with resets from save, discard, and controlled consumers.

  useEffect(
    // @terra-test-source docs.datatable.filter.sync-store
    () => {
      if (!hydrated) return;
      if (storeQuery !== query) setQuery(storeQuery);
    },
    [hydrated, query, storeQuery],
  );

  /*//////////////////////////////////////////////////
	HANDLERS
	//////////////////////////////////////////////////*/

  // QUOTED TOKENS
  // Preserve quoted phrases when extracting or replacing the active token.

  // @terra-test-source docs.datatable.filter.trailing-token
  // hygiene-ignore single-use -- Keep token extraction paired with replacement to preserve quoted query handling.
  const getWord = (text: string): string => {
    const trimmed = text.trim();
    let quoted = false;
    for (let i = trimmed.length - 1; i >= 0; i -= 1) {
      const character = trimmed[i];
      if (!character) continue;
      if (character === '"') quoted = !quoted;
      if (WHITESPACE.test(character) && !quoted) return trimmed.slice(i + 1);
    }
    return trimmed;
  };
  // @terra-test-source docs.datatable.filter.replace-token
  const replaceWord = (text: string, val: string): string => {
    const trimmed = text.trimEnd();
    let quoted = false;
    for (let i = trimmed.length - 1; i >= 0; i -= 1) {
      const character = trimmed[i];
      if (!character) continue;
      if (character === '"') quoted = !quoted;
      if (WHITESPACE.test(character) && !quoted) return `${trimmed.slice(0, i + 1)}${val}`.trim();
    }
    return val;
  };

  // SUGGESTIONS
  // Interpret the trailing token to offer matching directives, operators, and values.

  // @terra-test-source docs.datatable.filter.suggest
  const suggest = (text: string): void => {
    const word = getWord(text);
    const lower = word.toLowerCase();

    // Keep sort completion separate so field suggestions do not hide direction choices.

    if (lower.startsWith('sort:')) {
      const segments = word.split(':');
      const [sortToken, field = '', direction = ''] = segments;
      if (segments.length === 2) {
        const query = field.toLowerCase();
        // hygiene-ignore single-use -- Keep the distinct field roots named while the filter builds sort suggestions.
        const cols = Array.from(
          new Set(
            schema
              .map(
                // @terra-test-source docs.datatable.filter.sort-field-root
                ({ name: n }) => n.split('.')[0] ?? n,
              )
              .filter(Boolean),
          ),
        );
        setSuggestions(
          cols
            .filter(
              // @terra-test-source docs.datatable.filter.match-sort-field
              (n) => n.toLowerCase().includes(query),
            )
            .map(
              // @terra-test-source docs.datatable.filter.label-sort-field
              (n) => ({ label: `Sort by ${n}`, value: `Sort:${n}` }),
            ),
        );
        return;
      }
      if (segments.length === 3) {
        const query = direction.toLowerCase();
        setSuggestions(
          ['asc', 'desc']
            .filter(
              // @terra-test-source docs.datatable.filter.match-sort-direction
              (o) => o.toLowerCase().startsWith(query),
            )
            .map(
              // @terra-test-source docs.datatable.filter.label-sort-direction
              (o) => ({
                label: `Sort ${o}`,
                value: `${sortToken}:${field}:${o}`,
              }),
            ),
        );
        return;
      }
    }
    const [key = '', ...rest] = word.split(':');
    if (rest.length) {
      // Switch from field discovery to operator and value completion after field selection.

      const def = schema.find(
        // @terra-test-source docs.datatable.filter.find-field-definition
        ({ name: n }) => n.toLowerCase() === key.toLowerCase(),
      );
      if (!def) {
        setSuggestions([]);
        return;
      }
      // @terra-test-source docs.datatable.filter.resolve-field
      const remainder = rest.join(':');
      const op = remainder.match(OP_PATTERN)?.[0] ?? '';
      const search = (op ? remainder.slice(op.length) : remainder).replace(/^:/, '');
      // Offer matching operators while the user is still typing one.
      if (!op && !remainder.includes('"')) {
        const opts = [...(['text', 'select', 'string'].includes(def.type) ? ['contains'] : []), ...(['number', 'date'].includes(def.type) ? COMP_OPS : [])].filter(
          // @terra-test-source docs.datatable.filter.match-operator
          (o) => o.toLowerCase().startsWith(remainder.trim().toLowerCase()),
        );
        if (opts.length) {
          setSuggestions(
            opts.map(
              // @terra-test-source docs.datatable.filter.label-operator
              (o) => ({
                label: o === 'contains' ? o : `${o} (value)`,
                value: `${def.name}:${o}:`,
              }),
            ),
          );
          return;
        }
      }
      const nameContains = op.toLowerCase() === 'contains' && def.name.split('.').pop()?.toLowerCase() === 'name';
      // Suppress completions for an intentional quoted name phrase.
      if (nameContains && search.includes('"')) {
        setSuggestions([]);
        return;
      }
      // Show more partial matches for name searches, which commonly fan out.
      const limit = nameContains ? 25 : 10;
      const vals = def.type === 'boolean' ? ['true', 'false', 'Yes', 'No'] : def.options?.length ? [...def.options, ...(def.aliases?.['null'] ? [null] : [])] : collectUniqueValues(data, def.name);
      const base = `${def.name}:${op ? `${op}:` : ''}`;
      // @terra-test-source docs.datatable.filter.quote-value
      const wrap = (opt: string) => (opt.includes(' ') ? `"${opt}"` : opt);
      if (!remainder.trim()) {
        // Show valid operator shapes before narrowing to concrete values.
        setSuggestions([
          ...(['text', 'select', 'string'].includes(def.type) ? [{ label: 'contains', value: `${def.name}:contains:` }] : []),
          ...(['number', 'date'].includes(def.type)
            ? COMP_OPS.map(
                // @terra-test-source docs.datatable.filter.label-comparison
                (s) => ({
                  label: `${s} (value)`,
                  value: `${def.name}:${s}`,
                }),
              )
            : []),
          ...vals.slice(0, limit).map(
            // @terra-test-source docs.datatable.filter.label-initial-value
            (r) => {
              const opt = res(r, def);
              return { label: opt, value: `${base}${wrap(opt)}` };
            },
          ),
        ]);
        return;
      }
      // Narrow to concrete values once an operator or partial value is present.
      setSuggestions(
        vals
          .map(
            // @terra-test-source docs.datatable.filter.render-value
            (r) => res(r, def),
          )
          .filter(
            // @terra-test-source docs.datatable.filter.match-value
            (o) => o.toLowerCase().includes(search.trim().toLowerCase()),
          )
          .slice(0, limit)
          .map(
            // @terra-test-source docs.datatable.filter.label-matched-value
            (o) => ({ label: o, value: `${base}${wrap(o)}` }),
          ),
      );
      return;
    }
    // Keep control tokens and unused fields visible from the empty query state.
    setSuggestions([
      ...['AND', 'OR', '&&', '||', 'Sort:']
        .filter(
          // @terra-test-source docs.datatable.filter.match-control
          (t) => t.toLowerCase().startsWith(lower),
        )
        .map(
          // @terra-test-source docs.datatable.filter.label-control
          (t) => ({ label: t, value: `${t} ` }),
        ),
      ...schema
        .filter(
          // @terra-test-source docs.datatable.filter.match-field
          ({ name: n }) => n.toLowerCase().includes(lower),
        )
        .filter(
          // @terra-test-source docs.datatable.filter.omit-used-field
          ({ name: n }) => !usedKeys.has(n.toLowerCase()),
        )
        .map(
          // @terra-test-source docs.datatable.filter.label-field
          ({ name: n }) => ({ label: n, value: `${n}:` }),
        ),
    ]);
  };

  /*//////////////////////////////////////////////////
	RENDER
	//////////////////////////////////////////////////*/

  if (!hydrated) return null;

  return (
    <Cmd shouldFilter={false} className={cn('relative overflow-visible print:hidden', className)}>
      {/* INPUT */}
      <CmdInput
        value={query}
        onValueChange={
          // @terra-test-source docs.datatable.filter.change-query
          (val) => {
            blurGen.current += 1;
            if (blurTimer.current !== undefined) {
              window.clearTimeout(blurTimer.current);
              blurTimer.current = undefined;
            }
            setQuery(val);
            $filters.setKey('query', val.trim());
            suggest(val);
            setOpen(true);
          }
        }
        onBlur={
          // @terra-test-source docs.datatable.filter.close-on-blur
          (event) => {
            // hygiene-ignore single-use -- Capture the element during the React event; currentTarget is not retained after the event for delayed blur handling.
            const input = event.currentTarget;
            const gen = blurGen.current + 1;
            blurGen.current = gen;
            if (blurTimer.current !== undefined) window.clearTimeout(blurTimer.current);
            blurTimer.current = window.setTimeout(
              // @terra-test-source docs.datatable.filter.close-after-blur
              () => {
                // A delayed blur from the previous selection must not close suggestions after refocus.
                if (blurGen.current === gen && document.activeElement !== input) setOpen(false);
                blurTimer.current = undefined;
              },
              200,
            );
          }
        }
        onFocus={
          // @terra-test-source docs.datatable.filter.open-on-focus
          () => {
            blurGen.current += 1;
            if (blurTimer.current !== undefined) {
              window.clearTimeout(blurTimer.current);
              blurTimer.current = undefined;
            }
            suggest(query);
            setOpen(true);
          }
        }
        placeholder="Filter"
      />

      {/* SUGGESTIONS */}
      {open && suggestions.length > 0 && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-md border border-primary-6 bg-primary-2 shadow-lg">
          <CmdList>
            <CmdGroup>
              {suggestions.map(
                // @terra-test-source docs.datatable.filter.render-suggestions
                (s, i) => (
                  <CmdItem
                    key={i}
                    value={s.value}
                    onMouseDown={
                      // @terra-test-source docs.datatable.filter.keep-focus-on-select
                      (event) => event.preventDefault()
                    }
                    onSelect={
                      // @terra-test-source docs.datatable.filter.render-suggestion
                      // @terra-test-source docs.datatable.filter.select-suggestion
                      () => {
                        const next = replaceWord(query, s.value);
                        setQuery(next);
                        $filters.setKey('query', next.trim());
                        setSuggestions([]);
                        setOpen(false);
                      }
                    }
                  >
                    {s.label}
                  </CmdItem>
                ),
              )}
            </CmdGroup>
          </CmdList>
        </div>
      )}
    </Cmd>
  );
}
