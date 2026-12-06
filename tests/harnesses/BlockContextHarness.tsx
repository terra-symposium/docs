/**
 * Mounts Docs block context actions with nested, submenu, and fallback targets.
 */

import { useEffect, useRef, useState } from 'react';
import { BlockContext } from '../../src/components/docs/BlockContext.js';
import type { JSX } from 'react';

type Action = { text: string; onSelect?: () => void } | { text: string; sub: Action[] };
type ActionTarget = HTMLElement & { __blockActions?: Action[] };

export default function BlockContextHarness(): JSX.Element {
  const parent = useRef<HTMLDivElement>(null);
  const child = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState('');
  const [blockSelection, setBlockSelection] = useState('');
  const enabled = new URLSearchParams(window.location.search).get('disabled') !== 'true';

  useEffect(() => {
    if (parent.current)
      (parent.current as ActionTarget).__blockActions = [
        { text: 'Parent action', onSelect: () => setSelected('Parent action') },
        {
          text: 'More actions',
          sub: [{ text: 'Nested action', onSelect: () => setSelected('Nested action') }],
        },
      ];
    if (child.current)
      (child.current as ActionTarget).__blockActions = [
        { text: 'Child action', onSelect: () => setSelected('Child action') },
      ];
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
      <BlockContext enabled={enabled}>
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
