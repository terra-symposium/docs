/**
 * tests/harnesses/BlockContextHarness.tsx
 * Mounts Docs block context actions with nested, submenu, and fallback targets.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEffect, useRef, useState } from 'react';

// COMPONENTS
import { BlockContext } from '../../src/components/docs/context.js';

// TYPES
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Clickable context action or submenu in the nested fixture.
 */
type Action = { text: string; onSelect?: () => void } | { text: string; sub: Action[] };
/**
 * DOM element exposing its fixture context actions.
 */
type ActionTgt = HTMLElement & { __blockActions?: Action[] };

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Mounts parent, child, and fallback action targets with visible selection evidence.
 *
 * @return Context-menu browser fixture.
 */
export default function BlockContextHarness(): JSX.Element {
  const parent = useRef<HTMLDivElement>(null);
  const child = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState('');
  const [blockSelection, setBlockSelection] = useState('');

  useEffect(() => {
    if (parent.current)
      (parent.current as ActionTgt).__blockActions = [
        { text: 'Parent action', onSelect: () => setSelected('Parent action') },
        {
          text: 'More actions',
          sub: [{ text: 'Nested action', onSelect: () => setSelected('Nested action') }],
        },
      ];
    if (child.current) (child.current as ActionTgt).__blockActions = [{ text: 'Child action', onSelect: () => setSelected('Child action') }];
    const onBlockSelect = (event: Event) => {
      const detail = (event as CustomEvent<{ block: HTMLElement; decorator: HTMLElement }>).detail;
      setBlockSelection(`${detail.block.dataset.docsEditorBlock}:${detail.decorator.className}`);
    };
    document.addEventListener('docs:block-select', onBlockSelect);
    return () => document.removeEventListener('docs:block-select', onBlockSelect);
  }, []);

  return (
    <main className="theme-scope mx-auto min-h-svh max-w-3xl p-6">
      <h1>Block context fixture</h1>
      <BlockContext enabled={new URLSearchParams(window.location.search).get('disabled') !== 'true'}>
        <div ref={parent} className="context-wrapper" data-testid="parent-block">
          <div ref={child} data-docs-editor-block="Child" data-testid="child-block" tabIndex={0}>
            Right-click this block.
          </div>
        </div>
        <div className="context-wrapper">
          <div data-docs-editor-block="Fallback" data-testid="fallback-block" tabIndex={0}>
            Right-click for the default selection action.
          </div>
        </div>
      </BlockContext>
      <output data-testid="selected-action">{selected}</output>
      <output data-testid="block-selection">{blockSelection}</output>
    </main>
  );
}
