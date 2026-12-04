/**
 * src/components/datatable/editor/sources.tsx
 * Edits source mappings, merge settings, and field defaults.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { get, sortFieldsByName } from '../core/utils.js';

// COMPONENTS
import {
  ArrowRight as ArrowRightIcon,
  InformationSquare as InfoIcon,
  Json as JsonIcon,
  Settings as SettingsIcon,
  TrashCan as TrashIcon,
  Wikis as GlobeIcon,
} from '@carbon/icons-react';
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectVal,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@terra-symposium/styling/ui';

// DATA
import { FLEX_ITEMS_CENTER_GAP_2_CLASS } from '../class-names.js';

// TYPES
import type { JSX } from 'react';
import type { MergeMode, SrcEditorProps } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep source editing as a named tab component within the interface editor.
/**
 * Renders controls for source mappings, merge settings, and field values.
 *
 * @param editor - Current source editor state and its update actions.
 *
 * @returns The source editor interface.
 */
export function SrcsEditor({ editor }: { editor: SrcEditorProps }): JSX.Element {
  // prettier-ignore
  const {
		actions: { removeVirtualField, renameVirtualField, setActive, updateSource: updateSrc, updateSourceConfig: updateSrcCfg, updateSourceMapping: updateSrcMapping, },
		state: { active, fields, preview, groups, loading, source: src, sources: srcs },
	} = editor;

  // DATA
  // keep view-only derivations local so the editor props stay minimal and intentional
  const list = sortFieldsByName(fields);

  // RENDER
  return (
    <div>
      {/* SOURCES */}
      <div className="mb-6 flex items-center gap-2">
        {/* select */}
        <Select value={active || ''} onValueChange={setActive}>
          <SelectTrigger className="w-full max-w-sm">
            <SelectVal placeholder="Select Source" />
          </SelectTrigger>
          <SelectContent>
            {srcs.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <div className={FLEX_ITEMS_CENTER_GAP_2_CLASS}>
                  {s.source === 'local' ? <JsonIcon /> : <GlobeIcon />} {s.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* records in source */}
        {src && (
          <span className="mr-auto text-nowrap text-left text-xs text-primary-11">
            {src.recordCount.toLocaleString()} records • {src.type}
          </span>
        )}
        {/* source merge type */}
        {src && (
          <div className={FLEX_ITEMS_CENTER_GAP_2_CLASS}>
            {['upsert', 'patch'].includes(src.mergeMode) && (
              <Select
                value={src.mergeKey || ''}
                onValueChange={(mergeKey) => updateSrc({ mergeKey })}
              >
                <SelectTrigger className="w-40">
                  <SelectVal placeholder="Merge Key" />
                </SelectTrigger>
                <SelectContent>
                  {fields
                    .filter(
                      (f) =>
                        src.mapping[f.name] &&
                        [...groups.native, ...groups.inputs].includes(src.mapping[f.name] ?? ''),
                    )
                    .map((f) => (
                      <SelectItem key={f.name} value={f.name}>
                        {f.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
            <Select
              value={src.mergeMode}
              onValueChange={(mergeMode: MergeMode) => updateSrc({ mergeMode })}
            >
              <SelectTrigger className="w-40">
                <SelectVal placeholder="Mode" />
              </SelectTrigger>
              <SelectContent>
                {[
                  ['upsert', 'Upsert (Mix)'],
                  ['patch', 'Patch (Edit)'],
                  ['append', 'Append (New)'],
                ].map(([v, l]) => (
                  <SelectItem key={v ?? ''} value={v ?? ''}>
                    {l ?? ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* FIELDS */}
      {loading ? (
        // loading
        <div
          className="flex min-h-60 items-center justify-center"
          role="status"
          aria-label="Loading"
        >
          <Spinner />
        </div>
      ) : (
        // map native and virtual keys in one pass
        [
          ...groups.native.map((k) => ({ k, v: false })),
          ...groups.inputs.map((k) => ({ k, v: true })),
        ].map(({ k, v }) => {
          const field = fields.find((i) => src?.mapping[i.name] === k);
          // hygiene-ignore single-use -- Keep the bounded sample distinct from the full preview used for source suggestions.
          const sample = Array.from(new Set(preview.map((i) => get(i, k))))
            .filter(Boolean)
            .slice(0, 5);
          return (
            <div
              key={k}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 hover:bg-primary-2"
            >
              {/* origin field */}
              <div className={FLEX_ITEMS_CENTER_GAP_2_CLASS}>
                {v ? (
                  // virtual
                  <>
                    <Input
                      defaultValue={k}
                      onBlur={(event) => renameVirtualField(k, event.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      className="h-7 w-32 font-mono text-xs"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-7 px-2"
                      onClick={() => removeVirtualField(k)}
                    >
                      <TrashIcon />
                    </Button>
                  </>
                ) : (
                  // existing field
                  <span className="font-mono text-xs" title={k}>
                    {k}
                  </span>
                )}
                {/* examples found in data */}
                <TooltipProvider>
                  <Tooltip delayDuration={300}>
                    <TooltipTrigger>
                      <InfoIcon className="text-xs text-primary-11" />
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      <ul className="list-inside list-disc text-xs">
                        {sample.map((v) => (
                          <li key={String(v)} className="max-w-[200px] truncate">
                            {String(v)}
                          </li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              {/* transform icon */}
              <ArrowRightIcon className="text-primary-11" />
              {/* destination field */}
              <Select
                value={field?.name || ''}
                onValueChange={(val) => {
                  if (!src) return;
                  updateSrcMapping(k, val && val !== '__new__' ? val : undefined);
                }}
              >
                <SelectTrigger className="h-7 w-40 text-xs">
                  <SelectVal placeholder="Discard" />
                </SelectTrigger>
                <SelectContent>
                  {list.map((i) => (
                    <SelectItem key={i.name} value={i.name}>
                      {i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* defaults */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 px-0">
                    <SettingsIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 space-y-3" align="end">
                  <h4 className="font-medium">Config</h4>
                  {(['overrides', 'defaults'] as const).map((s) => (
                    <div key={s} className="space-y-1">
                      <p className="text-xs font-medium capitalize text-primary-11">
                        {s === 'overrides' ? 'Override' : 'Default'} Value
                      </p>
                      <Input
                        value={
                          !src || !field?.name
                            ? ''
                            : s === 'overrides'
                              ? (src.overrides[field.name] ?? '')
                              : (src.defaults[field.name] ?? '')
                        }
                        onChange={(event) => updateSrcCfg(s, field?.name ?? '', event.target.value)}
                        className="font-mono text-xs"
                        placeholder={s === 'overrides' ? 'Fixed Value' : 'Fallback Value'}
                      />
                    </div>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
          );
        })
      )}
    </div>
  );
}
