/**
 * tests/harnesses/BlockGuidanceHarness.tsx
 * Mounts source-backed block guidance with deterministic example and authoring notes.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { BlockGuidance } from '../../src/components/docs/guidance.js';

// DATA
import { HARNESS_PAGE_CLASS } from './layout-classes.js';

// TYPES
import type { BlockGuidanceEntry } from '../../src/components/docs/guidance.js';
import type { JSX } from 'react';

// hygiene-ignore single-use -- Read the fixture URL once at module initialization and preserve the same guidance object throughout rerenders.
const entry: BlockGuidanceEntry = {
  symbol: 'DocsRichBlock',
  useWhen: 'Use this block when readers need a worked example.',
  dos: ['Keep the example beside its explanation.'],
  constraints: ['Use a source-backed example.'],
  donts: ['Do not hide required context.'],
  insertionSteps: ['Open the insert menu.', 'Choose the block.'],
  code: '```mdx\n<Callout type="tip">Example</Callout>\n```',
  renderedExample: 'A rendered **example**.',
  renderKind: (new URLSearchParams(window.location.search).get('kind') ?? 'markdown') as BlockGuidanceEntry['renderKind'],
  editorImages: [],
};

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Mounts the deterministic authored block guidance entry selected by the fixture URL.
 *
 * @return The public block guidance fixture.
 */
export default function BlockGuidanceHarness(): JSX.Element {
  return (
    <main className={HARNESS_PAGE_CLASS}>
      <h1>Block guidance fixture</h1>
      <BlockGuidance entry={entry} />
    </main>
  );
}
