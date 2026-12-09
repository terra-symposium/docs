import { useEffect, useRef, useState } from 'react';
import { ExportDialog } from '../../src/components/workspace/export.js';
import type { DocsExportOpts, ExportTgt } from '../../src/lib/types.js';

type ExportHarnessWindow = Window & { __finishExport?: () => void };

export default function ExportHarness() {
  const [target, setTarget] = useState<ExportTgt>(null);
  const [payload, setPayload] = useState('');
  const finishExport = useRef<(() => void) | null>(null);

  useEffect(() => {
    const fixtureWindow = window as ExportHarnessWindow;
    fixtureWindow.__finishExport = () => finishExport.current?.();
    return () => {
      delete fixtureWindow.__finishExport;
    };
  }, []);

  return (
    <main>
      <h1>Export fixture</h1>
      <button
        onClick={() =>
          setTarget({
            paths: ['guide/start.md'],
            rootDir: 'guide',
            filename: 'guide.zip',
            title: 'Guide',
          })
        }
      >
        Open export
      </button>
      <output aria-label="Export payload">{payload}</output>
      <ExportDialog
        target={target}
        setTarget={setTarget}
        onExport={async (selectedTarget, options: DocsExportOpts, progress) => {
          setPayload(JSON.stringify({ selectedTarget, options }));
          progress(34);
          await new Promise<void>((resolve) => {
            finishExport.current = resolve;
          });
          finishExport.current = null;
          progress(100);
        }}
      />
    </main>
  );
}
