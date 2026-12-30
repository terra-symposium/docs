/**
 * tests/harnesses/ExportHarness.tsx
 * Mounts the actual export dialog with a deterministic asynchronous host callback.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEffect, useRef, useState } from 'react';

// COMPONENTS
import { Button } from '@terra-symposium/styling/ui';
import { ExportDialog } from '../../src/components/workspace/export.js';

// TYPES
import type { DocsExportOpts, ExportTgt } from '../../src/lib/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Mounts the export dialog with an externally controlled asynchronous completion callback.
 *
 * @return The export dialog and captured request payload fixture.
 */
export default function ExportHarness() {
  const [tgt, setTgt] = useState<ExportTgt>(null);
  const [payload, setPayload] = useState('');
  const finishExport = useRef<(() => void) | null>(null);

  useEffect(() => {
    const fixtureWindow = window as Window & { __finishExport?: () => void };
    fixtureWindow.__finishExport = () => finishExport.current?.();
    return () => {
      delete fixtureWindow.__finishExport;
    };
  }, []);

  return (
    <main>
      <h1>Export fixture</h1>
      <Button
        type="button"
        onClick={() =>
          setTgt({
            paths: ['guide/start.md'],
            rootDir: 'guide',
            filename: 'guide.zip',
            title: 'Guide',
          })
        }
      >
        Open export
      </Button>
      <output aria-label="Export payload">{payload}</output>
      <ExportDialog
        target={tgt}
        setTarget={setTgt}
        onExport={async (selectedTgt, opts: DocsExportOpts, progress) => {
          setPayload(JSON.stringify({ selectedTarget: selectedTgt, options: opts }));
          progress(34);
          await new Promise<void>((res) => {
            finishExport.current = res;
          });
          finishExport.current = null;
          progress(100);
        }}
      />
    </main>
  );
}
