import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/editor/sources.tsx
 * Controls the sourcing and processing of data for just in time aggregation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// components
import { Button } from '@terra-symposium/styling/ui';
import { Input } from '@terra-symposium/styling/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@terra-symposium/styling/ui';
// icons
import { get, sortFieldsByName } from '../core/utils.js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@terra-symposium/styling/ui';
import { Spinner } from '@terra-symposium/styling/ui';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@terra-symposium/styling/ui';
import { ArrowRight as ArrowRightIcon } from '@carbon/icons-react';
import { InformationSquare as InfoIcon } from '@carbon/icons-react';
import { Json as JsonIcon } from '@carbon/icons-react';
import { Settings as SettingsIcon } from '@carbon/icons-react';
import { TrashCan as TrashIcon } from '@carbon/icons-react';
import { Wikis as GlobeIcon } from '@carbon/icons-react';
// types
import type { MergeMode, SourceEditorProps } from '../core/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the data source mapping interface.
 *
 * @param props - Structured editor state and actions.
 */
export function SourcesEditor({ editor }: { editor: SourceEditorProps }): JSX.Element {
  // prettier-ignore
  const {
		actions: { removeVirtualField, renameVirtualField, setActive, updateSource, updateSourceConfig, updateSourceMapping, },
		state: { active, fields, preview, groups, loading, source, sources },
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
            <SelectValue placeholder="Select Source" />
          </SelectTrigger>
          <SelectContent>
            {sources.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <div className="flex items-center gap-2">
                  {s.source === 'local' ? <JsonIcon /> : <GlobeIcon />} {s.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* records in source */}
        {source && (
          <span className="mr-auto text-nowrap text-left text-xs text-primary-11">
            {source.recordCount.toLocaleString()} records • {source.type}
          </span>
        )}
        {/* source merge type */}
        {source && (
          <div className="flex items-center gap-2">
            {['upsert', 'patch'].includes(source.mergeMode) && (
              <Select
                value={source.mergeKey || ''}
                onValueChange={(mergeKey) => updateSource({ mergeKey })}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Merge Key" />
                </SelectTrigger>
                <SelectContent>
                  {fields
                    .filter(
                      (field) =>
                        source.mapping[field.name] &&
                        [...groups.native, ...groups.inputs].includes(
                          source.mapping[field.name] ?? '',
                        ),
                    )
                    .map((field) => (
                      <SelectItem key={field.name} value={field.name}>
                        {field.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
            <Select
              value={source.mergeMode}
              onValueChange={(mergeMode: MergeMode) => updateSource({ mergeMode })}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Mode" />
              </SelectTrigger>
              <SelectContent>
                {[
                  ['upsert', 'Upsert (Mix)'],
                  ['patch', 'Patch (Edit)'],
                  ['append', 'Append (New)'],
                ].map(([value, label]) => (
                  <SelectItem key={value ?? ''} value={value ?? ''}>
                    {label ?? ''}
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
          const field = fields.find((item) => source?.mapping[item.name] === k);
          const sample = Array.from(new Set(preview.map((item) => get(item, k))))
            .filter(Boolean)
            .slice(0, 5);
          return (
            <div
              key={k}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 hover:bg-primary-2"
            >
              {/* origin field */}
              <div className="flex items-center gap-2">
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
                        {sample.map((value) => (
                          <li key={String(value)} className="max-w-[200px] truncate">
                            {String(value)}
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
                  if (!source) return;
                  updateSourceMapping(k, val && val !== '__new__' ? val : undefined);
                }}
              >
                <SelectTrigger className="h-7 w-40 text-xs">
                  <SelectValue placeholder="Discard" />
                </SelectTrigger>
                <SelectContent>
                  {list.map((item) => (
                    <SelectItem key={item.name} value={item.name}>
                      {item.name}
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
                  {(['overrides', 'defaults'] as const).map((section) => (
                    <div key={section} className="space-y-1">
                      <p className="text-xs font-medium capitalize text-primary-11">
                        {section === 'overrides' ? 'Override' : 'Default'} Value
                      </p>
                      <Input
                        value={
                          !source || !field?.name
                            ? ''
                            : section === 'overrides'
                              ? (source.overrides[field.name] ?? '')
                              : (source.defaults[field.name] ?? '')
                        }
                        onChange={(event) =>
                          updateSourceConfig(section, field?.name ?? '', event.target.value)
                        }
                        className="font-mono text-xs"
                        placeholder={section === 'overrides' ? 'Fixed Value' : 'Fallback Value'}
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
