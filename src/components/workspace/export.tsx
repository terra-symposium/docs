/**
 * src/components/workspace/export.tsx
 * Presents document export options and progress in a shared dialog.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useState } from 'react';

// COMPONENTS
import { ErrBoundary as DocsErrBoundary } from '@terra-symposium/boundaries/react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MappedFormFields,
  Progress,
} from '@terra-symposium/styling/ui';

// TYPES
import type { ReactElement } from 'react';
import type { DocsExportOpts, ExportTgt } from '../../lib/types.js';

/*//////////////////////////////////////////////////
EXPORT OPTIONS
//////////////////////////////////////////////////*/

const TEXT_SM_FONT_MEDIUM_TEXT_PRIMARY_12_CLASS = 'text-sm font-medium text-primary-12';

/**
 * Displays export format options and reports progress while preparing a document export.
 *
 * @param tgt Selected export target, or `null` while the dialog is closed.
 * @param setTgt Updates the selected export target.
 * @param disabled Whether export controls should be disabled.
 * @param onExport Runs the requested export and reports its progress.
 *
 * @returns The export dialog when an export target is selected, otherwise `null`.
 */
// @terra-test-source docs.workspace.export-dialog
export function ExportDialog({
  target: tgt,
  setTarget: setTgt,
  disabled,
  onExport,
}: {
  target: ExportTgt;
  setTarget: (val: ExportTgt) => void;
  disabled?: boolean;
  onExport: (
    tgt: Exclude<ExportTgt, null>,
    opts: DocsExportOpts,
    progress: (val: number) => void,
  ) => Promise<void>;
}): ReactElement | null {
  const [opts, setOpts] = useState<DocsExportOpts>({
    flatten: false,
    format: 'raw',
    filters: { pages: true, pdfs: true, images: true, youtube: true, tsdocs: true, other: true },
    merges: { pages: false, pdfs: false, images: false, youtube: false, tsdocs: false },
  });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  if (!tgt) return null;
  const contentTypes = [
    { key: 'pages', label: 'Text' },
    { key: 'pdfs', label: 'PDFs' },
    { key: 'images', label: 'Images' },
    { key: 'youtube', label: 'YouTube Transcripts' },
    { key: 'tsdocs', label: 'TSDocs' },
    { key: 'other', label: 'Other' },
  ] as const;
  // hygiene-ignore single-use -- Keep form serialization named as the boundary between editor state and exported data.
  const exportFormData = {
    groups: [
      {
        title: 'Include Content',
        titleClassName: TEXT_SM_FONT_MEDIUM_TEXT_PRIMARY_12_CLASS,
        grid: 'grid-cols-2 gap-3',
        fields: contentTypes.map(
          // @terra-test-source docs.workspace.export-dialog.filter-fields
          ({ key, label }) => ({
            type: 'checkbox' as const,
            id: `filter-${key}`,
            label,
            orientation: 'horizontal' as const,
            checked: opts.filters[key],
            disabled: disabled || busy,
            // @terra-test-source docs.workspace.export-dialog.filter-change
            onCheckedChange: (checked: boolean) =>
              setOpts(
                // @terra-test-source docs.workspace.export-dialog.filter-update
                (prev) => ({
                  ...prev,
                  filters: { ...prev.filters, [key]: checked },
                }),
              ),
          }),
        ),
      },
      {
        title: 'Merge',
        titleClassName: TEXT_SM_FONT_MEDIUM_TEXT_PRIMARY_12_CLASS,
        grid: 'grid-cols-2 gap-3',
        fields: contentTypes
          .filter(
            // @terra-test-source docs.workspace.export-dialog.merge-filter
            (
              contentType,
            ): contentType is Exclude<(typeof contentTypes)[number], { key: 'other' }> =>
              contentType.key !== 'other',
          )
          .map(
            // @terra-test-source docs.workspace.export-dialog.merge-fields
            ({ key, label }) => ({
              type: 'checkbox' as const,
              id: `merge-${key}`,
              label,
              orientation: 'horizontal' as const,
              checked: opts.merges[key] && opts.filters[key],
              disabled: disabled || busy || !opts.filters[key],
              ...(!opts.filters[key] ? { labelClassName: 'opacity-50' } : {}),
              // @terra-test-source docs.workspace.export-dialog.merge-change
              onCheckedChange: (checked: boolean) =>
                setOpts(
                  // @terra-test-source docs.workspace.export-dialog.merge-update
                  (prev) => ({
                    ...prev,
                    merges: { ...prev.merges, [key]: checked },
                  }),
                ),
            }),
          ),
      },
      {
        title: 'Processing Options',
        titleClassName: TEXT_SM_FONT_MEDIUM_TEXT_PRIMARY_12_CLASS,
        grid: 'grid-cols-1 gap-3',
        fields: [
          {
            type: 'checkbox' as const,
            id: 'opt-flatten',
            label: 'Flatten folder structure',
            orientation: 'horizontal' as const,
            checked: opts.flatten,
            disabled: disabled || busy,
            // @terra-test-source docs.workspace.export-dialog.flatten-change
            onCheckedChange: (checked: boolean) =>
              setOpts(
                // @terra-test-source docs.workspace.export-dialog.flatten-update
                (prev) => ({ ...prev, flatten: checked }),
              ),
          },
          {
            type: 'checkbox' as const,
            id: 'opt-format',
            label: 'Convert Pages to PDF',
            orientation: 'horizontal' as const,
            checked: opts.format === 'pdf',
            disabled: disabled || busy || !opts.filters.pages,
            // @terra-test-source docs.workspace.export-dialog.format-change
            onCheckedChange: (checked: boolean) =>
              setOpts(
                // @terra-test-source docs.workspace.export-dialog.format-update
                (prev) => ({ ...prev, format: checked ? 'pdf' : 'raw' }),
              ),
          },
        ],
      },
    ],
  };

  // RENDER
  return (
    <DocsErrBoundary name="ExportDialog">
      <Dialog
        open
        onOpenChange={
          // @terra-test-source docs.workspace.export-dialog.dismiss
          (o) => !busy && !o && setTgt(null)
        }
      >
        <DialogContent size="sm" aria-busy={busy}>
          {/* HEADER */}
          <DialogHeader>
            <DialogTitle>Export {tgt.title}</DialogTitle>
            <DialogDescription>
              Select the content and formats to include in your export.
            </DialogDescription>
          </DialogHeader>

          {/* FIELD */}
          <div className="space-y-6 py-4">
            {exportFormData.groups.map(
              // @terra-test-source docs.workspace.export-dialog.render-groups
              (group) => (
                <section key={group.title} role="group" aria-label={group.title}>
                  <h3 className={group.titleClassName}>{group.title}</h3>
                  <MappedFormFields data={group.fields} layout="contents" className={group.grid} />
                </section>
              ),
            )}
          </div>

          {/* FOOTER */}
          <DialogFooter>
            {busy ? (
              <div className="flex w-full items-center gap-4" role="status" aria-live="polite">
                <Progress
                  value={progress}
                  className="h-2 flex-1"
                  aria-label={`Exporting ${tgt.title} progress`}
                  aria-valuetext={`${progress}%`}
                />
                <span className="font-mono text-sm">{progress}%</span>
              </div>
            ) : (
              <>
                <Button
                  variant="ghost"
                  onClick={
                    // @terra-test-source docs.workspace.export-dialog.cancel
                    () => {
                      setTgt(null);
                    }
                  }
                >
                  Cancel
                </Button>
                <Button
                  onClick={
                    // @terra-test-source docs.workspace.export-dialog.start
                    () => {
                      void (
                        // @terra-test-source docs.workspace.export-dialog.run
                        async () => {
                          setBusy(true);
                          setProgress(0);
                          try {
                            await onExport(
                              tgt,
                              {
                                ...opts,
                                merges: {
                                  pages: opts.merges.pages && opts.filters.pages,
                                  pdfs: opts.merges.pdfs && opts.filters.pdfs,
                                  images: opts.merges.images && opts.filters.images,
                                  youtube: opts.merges.youtube && opts.filters.youtube,
                                  tsdocs: opts.merges.tsdocs && opts.filters.tsdocs,
                                },
                              },
                              setProgress,
                            );
                            setTgt(null);
                          } finally {
                            setBusy(false);
                          }
                        }
                      )();
                    }
                  }
                  disabled={!Object.values(opts.filters).some(Boolean)}
                >
                  Download ZIP
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DocsErrBoundary>
  );
}
