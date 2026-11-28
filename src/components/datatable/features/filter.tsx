import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/features/filter.tsx
 * Command-style filter input that builds structured queries with contextual suggestions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { FILTER_OPERATORS } from '../core/shared.js';
import { collectUniqueValues, resolve, $filters, parse } from '../core/utils.js';
import { useStore } from '@nanostores/react';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@terra-symposium/styling/ui';
import { cn } from '@terra-symposium/styling/ui';
import { useEffect, useMemo, useState } from 'react';
// types
import type { DataRecord, SchemaAttribute } from '../core/types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const ESCAPED_OPERATORS = [...FILTER_OPERATORS, 'contains'].map((operator) =>
  operator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
);
const OPERATOR_PATTERN = new RegExp(`^(${ESCAPED_OPERATORS.join('|')})`, 'i');
const COMPARISON_OPERATORS = FILTER_OPERATORS.filter(
  (operator) => operator.includes('>') || operator.includes('<'),
);

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the interactive query builder for table filtering.
 *
 * @param props - Component props.
 * @returns JSX fragment containing the filter input and suggestion list.
 */
export function Filter({
  data,
  schema,
  className,
}: {
  data: DataRecord[];
  schema: SchemaAttribute[];
  className?: string;
}): JSX.Element | null {
  // STATES
  // cache the persisted query so hydration keeps the command palette aligned with global state
  const storeQuery = useStore($filters).query ?? '';
  const [query, setQuery] = useState<string>(storeQuery);
  const [suggestions, setSuggestions] = useState<{ label: string; value: string }[]>([]);
  const [open, setOpen] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  // track which field keys already appear in the query to avoid duplicate suggestions
  const usedKeys = useMemo(() => {
    const tokens = parse(query);
    return new Set([...tokens.and, ...tokens.or].map((token) => token.key.toLowerCase()));
  }, [query]);

  /*//////////////////////////////////////////////////
	EFFECTS
	//////////////////////////////////////////////////*/

  // FLAG HYDRATION
  // flag when client hydration completes so the interactive command palette only renders client-side
  useEffect(() => {
    setHydrated(true);
  }, []);

  // STORE SYNC
  // keep the input aligned with external filter resets from save/discard and controlled consumers
  useEffect(() => {
    if (!hydrated) return;
    if (storeQuery !== query) setQuery(storeQuery);
  }, [hydrated, query, storeQuery]);

  /*//////////////////////////////////////////////////
	HANDLERS
	//////////////////////////////////////////////////*/

  // QUOTED TOKENS
  // keep the active token intact when users wrap contains values in quotes to protect spaces
  const getWord = (text: string): string => {
    const trimmed = text.trim();
    let quoted = false;
    for (let i = trimmed.length - 1; i >= 0; i -= 1) {
      const character = trimmed[i];
      if (!character) continue;
      if (character === '"') quoted = !quoted;
      if (/\s/.test(character) && !quoted) return trimmed.slice(i + 1);
    }
    return trimmed;
  };
  const replaceWord = (text: string, value: string): string => {
    const trimmed = text.trimEnd();
    let quoted = false;
    for (let i = trimmed.length - 1; i >= 0; i -= 1) {
      const character = trimmed[i];
      if (!character) continue;
      if (character === '"') quoted = !quoted;
      if (/\s/.test(character) && !quoted) return `${trimmed.slice(0, i + 1)}${value}`.trim();
    }
    return value;
  };

  // SUGGEST FILTER ON TYPE
  // interpret the trailing token and assemble context-aware completions for directives, operators, and remaining fields
  const suggest = (text: string): void => {
    const word = getWord(text);
    const lower = word.toLowerCase();
    // keep sort authoring on a separate path so field/value suggestions never hide asc/desc completions
    if (lower.startsWith('sort:')) {
      const segments = word.split(':');
      const [sortToken, field = '', direction = ''] = segments;
      if (segments.length === 2) {
        const query = field.toLowerCase();
        const columns = Array.from(
          new Set(schema.map(({ name }) => name.split('.')[0] ?? name).filter(Boolean)),
        );
        setSuggestions(
          columns
            .filter((name) => name.toLowerCase().includes(query))
            .map((name) => ({ label: `Sort by ${name}`, value: `Sort:${name}` })),
        );
        return;
      }
      if (segments.length === 3) {
        const query = direction.toLowerCase();
        setSuggestions(
          ['asc', 'desc']
            .filter((option) => option.toLowerCase().startsWith(query))
            .map((option) => ({
              label: `Sort ${option}`,
              value: `${sortToken}:${field}:${option}`,
            })),
        );
        return;
      }
    }
    const [key = '', ...rest] = word.split(':');
    if (rest.length) {
      // once a field is chosen, switch from field discovery to operator/value completion for that field
      const definition = schema.find(({ name }) => name.toLowerCase() === key.toLowerCase());
      if (!definition) {
        setSuggestions([]);
        return;
      }
      const remainder = rest.join(':');
      const operatorMatch = remainder.match(OPERATOR_PATTERN);
      const operator = operatorMatch?.[0] ?? '';
      const search = (operator ? remainder.slice(operator.length) : remainder).replace(/^:/, '');
      // keep operator discovery alive while the user is still typing the operator itself
      if (!operator && !remainder.includes('"')) {
        const options = [
          ...(['text', 'select', 'string'].includes(definition.type) ? ['contains'] : []),
          ...(['number', 'date'].includes(definition.type) ? COMPARISON_OPERATORS : []),
        ].filter((option) => option.toLowerCase().startsWith(remainder.trim().toLowerCase()));
        if (options.length) {
          setSuggestions(
            options.map((option) => ({
              label: option === 'contains' ? option : `${option} (value)`,
              value: `${definition.name}:${option}:`,
            })),
          );
          return;
        }
      }
      const nameContains =
        operator.toLowerCase() === 'contains' &&
        definition.name.split('.').pop()?.toLowerCase() === 'name';
      // quoted name searches are usually deliberate phrases, so suppress suggestions once quoting starts
      if (nameContains && search.includes('"')) {
        setSuggestions([]);
        return;
      }
      // name contains filters usually fan out into many partial matches, so keep more of them visible
      const limit = nameContains ? 25 : 10;
      const values =
        definition.type === 'boolean'
          ? ['true', 'false', 'Yes', 'No']
          : definition.options?.length
            ? [...definition.options, ...(definition.aliases?.['null'] ? [null] : [])]
            : collectUniqueValues(data, definition.name);
      const base = `${definition.name}:${operator ? `${operator}:` : ''}`;
      const wrap = (option: string) => (option.includes(' ') ? `"${option}"` : option);
      if (!remainder.trim()) {
        // with only a field token present, teach the user the next valid shapes before narrowing to values
        setSuggestions([
          ...(['text', 'select', 'string'].includes(definition.type)
            ? [{ label: 'contains', value: `${definition.name}:contains:` }]
            : []),
          ...(['number', 'date'].includes(definition.type)
            ? COMPARISON_OPERATORS.map((symbol) => ({
                label: `${symbol} (value)`,
                value: `${definition.name}:${symbol}`,
              }))
            : []),
          ...values.slice(0, limit).map((raw) => {
            const option = resolve(raw, definition);
            return { label: option, value: `${base}${wrap(option)}` };
          }),
        ]);
        return;
      }
      // after an operator or partial value is present, narrow suggestions to matching concrete values
      setSuggestions(
        values
          .map((raw) => resolve(raw, definition))
          .filter((option) => option.toLowerCase().includes(search.trim().toLowerCase()))
          .slice(0, limit)
          .map((option) => ({ label: option, value: `${base}${wrap(option)}` })),
      );
      return;
    }
    // the empty/root state mixes control tokens with still-unused fields so query construction stays discoverable
    setSuggestions([
      ...['AND', 'OR', '&&', '||', 'Sort:']
        .filter((token) => token.toLowerCase().startsWith(lower))
        .map((token) => ({ label: token, value: `${token} ` })),
      ...schema
        .filter(({ name }) => name.toLowerCase().includes(lower))
        .filter(({ name }) => !usedKeys.has(name.toLowerCase()))
        .map(({ name }) => ({ label: name, value: `${name}:` })),
    ]);
  };

  /*//////////////////////////////////////////////////
	RENDER
	//////////////////////////////////////////////////*/

  // validation
  if (!hydrated) return null;
  // render
  return (
    <Command
      shouldFilter={false}
      className={cn('relative overflow-visible print:hidden', className)}
    >
      {/* imput */}
      <CommandInput
        value={query}
        onValueChange={(value) => {
          setQuery(value);
          $filters.setKey('query', value.trim());
          suggest(value);
          setOpen(true);
        }}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 200);
        }}
        onFocus={() => {
          suggest(query);
          setOpen(true);
        }}
        placeholder="Filter"
      />
      {/* suggestions */}
      {open && suggestions.length > 0 && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-md border border-primary-6 bg-primary-2 shadow-lg">
          <CommandList>
            <CommandGroup>
              {suggestions.map((suggestion, index) => (
                <CommandItem
                  key={index}
                  value={suggestion.value}
                  onSelect={() => {
                    const next = replaceWord(query, suggestion.value);
                    setQuery(next);
                    $filters.setKey('query', next.trim());
                    setSuggestions([]);
                    setOpen(false);
                  }}
                >
                  {suggestion.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </div>
      )}
    </Command>
  );
}
