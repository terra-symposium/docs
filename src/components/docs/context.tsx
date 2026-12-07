/**
 * src/components/docs/context.tsx
 * Stores the current Docs block editor context and shared state.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useRef, useState } from 'react';

// COMPONENTS
import { CtxMenu, CtxMenuContent, CtxMenuItem, CtxMenuSeparator, CtxMenuSub, CtxMenuSubContent, CtxMenuSubTrigger, CtxMenuTrigger } from '@terra-symposium/styling/ui';
import { ErrBoundary } from '@terra-symposium/boundaries/react';

// TYPES
import type { JSX, ReactNode } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * One selectable command in a Docs block context menu.
 */
type BlockActionItem = {
  text: string;
  icon?: ReactNode;
  variant?: 'default' | 'destructive';
  onSelect?: () => void;
};

/**
 * Cmd, separator, or submenu entry collected from the clicked block and its ancestors.
 */
type BlockAction = BlockActionItem | { sep: true } | { text: string; icon?: ReactNode; sub: BlockActionItem[] };

/**
 * DOM element carrying optional commands used by the shared block context menu.
 */
type BlockActionTgt = HTMLElement & { __blockActions?: BlockAction[] };

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Shows registered block actions and returns focus after the selected action runs.
 *
 * @param children - Editor content whose block actions are collected on context-menu input.
 * @param enabled - Whether to install the menu trigger around the content.
 *
 * @returns The content with block context-menu actions when enabled.
 */
// @terra-test-source docs.authoring.block-context.wrapper
export function BlockContext({ children, enabled = true }: { children: ReactNode; enabled?: boolean }): JSX.Element {
  const [actions, setActions] = useState<BlockAction[] | null>(null);
  const selectedAction = useRef<Array<(() => void) | null>>([]);
  if (!enabled) return <>{children}</>;
  return (
    <ErrBoundary name="BlockContext">
      <CtxMenu
        onOpenChange={
          /* @terra-test-source docs.authoring.block-context.close */
          (o) => !o && setActions(null)
        }
      >
        <CtxMenuTrigger asChild>
          <div className="context-menu">
            <div
              className="relative w-full"
              onContextMenuCapture={
                /* @terra-test-source docs.authoring.block-context.collect */
                (e) => {
                  let curr: BlockActionTgt | null =
                    e.target instanceof HTMLElement ? (e.target as BlockActionTgt) : e.target instanceof Node ? (e.target.parentElement as BlockActionTgt | null) : null;
                  const nActions: BlockAction[] = [];
                  while (curr && curr !== e.currentTarget) {
                    if (curr.__blockActions?.length) {
                      if (nActions.length) nActions.push({ sep: true });
                      nActions.push(...curr.__blockActions);
                    }
                    curr = curr.parentElement as BlockActionTgt | null;
                  }
                  if (!nActions.length) {
                    const block = (e.target as HTMLElement).closest<HTMLElement>('[data-docs-editor-block], [data-docs-block], [data-block]');
                    if (!block) {
                      e.stopPropagation();
                      return;
                    }
                    nActions.push({
                      text: 'Select block',
                      // @terra-test-source docs.authoring.block-context.fallback-select
                      onSelect: () =>
                        document.dispatchEvent(
                          new CustomEvent('docs:block-select', {
                            detail: {
                              block,
                              decorator: block.closest('.context-wrapper') || block,
                            },
                          }),
                        ),
                    });
                  }
                  setActions(nActions);
                }
              }
            >
              {children}
            </div>
          </div>
        </CtxMenuTrigger>
        <CtxMenuContent
          className="w-64"
          onCloseAutoFocus={
            /* @terra-test-source docs.authoring.block-context.run-selection */
            (e) => {
              if (!selectedAction.current.length) return;
              e.preventDefault();
              selectedAction.current.splice(0, 1)[0]?.();
            }
          }
        >
          {actions?.map(
            /* @terra-test-source docs.authoring.block-context.render-actions */
            (a, i) => {
              if ('sep' in a) return <CtxMenuSeparator key={`separator-${i}`} />;
              if ('sub' in a) {
                return (
                  <CtxMenuSub key={a.text}>
                    <CtxMenuSubTrigger>
                      {a.icon} {a.text}
                    </CtxMenuSubTrigger>
                    <CtxMenuSubContent>
                      {a.sub.map(
                        /* @terra-test-source docs.authoring.block-context.render-subactions */
                        (i) => (
                          <CtxMenuItem
                            key={i.text}
                            intent={'intent' in i ? (i.intent as never) : undefined}
                            onSelect={
                              /* @terra-test-source docs.authoring.block-context.select-subaction */
                              () => {
                                selectedAction.current[0] = i.onSelect ?? null;
                              }
                            }
                          >
                            {i.icon} {i.text}
                          </CtxMenuItem>
                        ),
                      )}
                    </CtxMenuSubContent>
                  </CtxMenuSub>
                );
              }
              return (
                <CtxMenuItem
                  key={a.text}
                  intent={'intent' in a ? (a.intent as never) : undefined}
                  onSelect={
                    /* @terra-test-source docs.authoring.block-context.select-action */
                    () => {
                      selectedAction.current.splice(0, 1, a.onSelect ?? null);
                    }
                  }
                >
                  {a.icon} {a.text}
                </CtxMenuItem>
              );
            },
          )}
        </CtxMenuContent>
      </CtxMenu>
    </ErrBoundary>
  );
}
