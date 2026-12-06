/**
 * Mounts source-backed block guidance with deterministic example and authoring notes.
 */

import { BlockGuidance } from '../../src/components/docs/BlockGuidance.js';
import type { BlockGuidanceEntry } from '../../src/components/docs/BlockGuidance.js';
import type { JSX } from 'react';

const entry: BlockGuidanceEntry = {
  symbol: 'DocsRichBlock',
  useWhen: 'Use this block when readers need a worked example.',
  dos: ['Keep the example beside its explanation.'],
  constraints: ['Use a source-backed example.'],
  donts: ['Do not hide required context.'],
  insertionSteps: ['Open the insert menu.', 'Choose the block.'],
  code: '```mdx\n<Callout type="tip">Example</Callout>\n```',
  renderedExample: 'A rendered **example**.',
  renderKind: (new URLSearchParams(window.location.search).get('kind') ??
    'markdown') as BlockGuidanceEntry['renderKind'],
  editorImages: [],
};

export default function BlockGuidanceHarness(): JSX.Element {
  return (
    <main className="theme-scope mx-auto min-h-svh max-w-5xl p-6">
      <h1>Block guidance fixture</h1>
      <BlockGuidance entry={entry} />
    </main>
  );
}
