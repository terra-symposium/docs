/**
 * tests/workspace/browser/state.spec.ts
 * Browser contracts for persisted and subscribed Docs workspace state.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '../../harnesses/workspace-support';

// DATA
import { XL_VIEWPORT_TEST } from '../../harnesses/workspace-support';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Browser harness window exposing the real workspace state and mounted-observer helpers.
 */
type StateWindow = Window & {
  __docsState: typeof import('../../../src/lib/workspace/state') & {
    batch: (callback: () => void) => void;
    mountAtom: (name: string) => Promise<number>;
    mountTransition: () => Promise<number>;
    observerValues: (id: number) => unknown[];
    unmount: (id: number) => Promise<void>;
  };
};

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe('workspace state', () => {
  // @terra-test-id docs.workspace.state.read-storage
  // @terra-test-id docs.workspace.state.write-storage
  // @terra-test-id docs.workspace.state.mode-valid
  // @terra-test-id docs.workspace.state.sidebar-valid
  // @terra-test-id docs.workspace.state.sidebar-persist-listener
  // @terra-test-id docs.workspace.state.mode-persist-listener
  // @terra-test-id docs.workspace.state.cursor-ghost-listener
  test('loads valid persisted settings and persists mode, sidebar, and cursor state', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('state-seeded')) return;
      localStorage.setItem('docs-mode', JSON.stringify('unknown-mode'));
      localStorage.setItem('docs-sidebar-open', '{invalid-json');
      sessionStorage.setItem('state-seeded', 'true');
    });
    await page.goto('/state-harness/');
    // hygiene-ignore single-use -- Read fallback state before writing and rehydrating the persisted values.
    const fallback = await page.evaluate(() => {
      const state = (window as unknown as StateWindow).__docsState;
      return [state.$mode.get(), state.$sidebar.get()];
    });
    await page.evaluate(() => {
      localStorage.setItem('docs-mode', JSON.stringify('edit'));
      localStorage.setItem('docs-sidebar-open', JSON.stringify(false));
    });
    await page.reload();
    const result = await page.evaluate(() => {
      const state = (window as unknown as StateWindow).__docsState;
      // hygiene-ignore single-use -- Snapshot initial store values before mutating mode and sidebar.
      const initial = [state.$mode.get(), state.$sidebar.get()];
      state.$mode.set('attachments');
      state.$sidebar.set(true);
      state.$cursor.set({ anchorOffset: 1, focusOffset: 2 } as never);
      state.$cursor.set(null);
      return {
        initial,
        persisted: [localStorage.getItem('docs-mode'), localStorage.getItem('docs-sidebar-open')],
        ghost: state.$cursorGhost.get(),
        mode: state.$mode.get(),
        sidebar: state.$sidebar.get(),
      };
    });
    expect(fallback).toEqual(['view', true]);
    expect(result.initial).toEqual(['edit', false]);
    expect(result.persisted).toEqual(['"attachments"', 'true']);
    expect(result.mode).toBe('attachments');
    expect(result.sidebar).toBe(true);
    expect(result.ghost).toEqual({ anchorOffset: 1, focusOffset: 2 });
  });

  // @terra-test-id docs.workspace.state.read-storage-unavailable
  test('uses defaults when browser storage rejects reads', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException('Storage access denied', 'SecurityError');
      };
    });
    await page.goto('/state-harness/');

    expect(
      await page.evaluate(() => {
        const state = (window as unknown as StateWindow).__docsState;
        return [state.$mode.get(), state.$sidebar.get()];
      }),
    ).toEqual(['view', true]);
  });

  // @terra-test-id docs.workspace.state.use-atom
  // @terra-test-id docs.workspace.state.atom-subscribe
  // @terra-test-id docs.workspace.state.atom-notify
  // @terra-test-id docs.workspace.state.atom-snapshot
  // @terra-test-id docs.workspace.state.atom-server-snapshot
  test('useAtom follows store updates and unsubscribes on unmount', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/state-harness/');
    const vals = await page.evaluate(async () => {
      const state = (window as unknown as StateWindow).__docsState;
      const id = await state.mountAtom('$hydrating');
      state.batch(() => state.$hydrating.set(3));
      // hygiene-ignore single-use -- Read observer state before unmounting the subscriber.
      const beforeUnmount = state.observerValues(id);
      await state.unmount(id);
      state.batch(() => state.$hydrating.set(4));
      return {
        beforeUnmount,
        afterUnmount: state.observerValues(id),
        current: state.$hydrating.get(),
      };
    });
    expect(vals.beforeUnmount[0]).toBe(0);
    expect(vals.beforeUnmount).toContain(3);
    expect(vals.afterUnmount).toEqual(vals.beforeUnmount);
    expect(vals.current).toBe(4);
  });

  // @terra-test-id docs.workspace.state.set-transition
  // @terra-test-id docs.workspace.state.notify-listener
  // @terra-test-id docs.workspace.state.clear-transition
  // @terra-test-id docs.workspace.state.use-transition-state
  // @terra-test-id docs.workspace.state.transition-effect
  // @terra-test-id docs.workspace.state.transition-subscriber
  // @terra-test-id docs.workspace.state.transition-cleanup
  test('transition state notifies listeners, updates React, clears to idle, and cleans up', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/state-harness/');
    const vals = await page.evaluate(async () => {
      const state = (window as unknown as StateWindow).__docsState;
      const id = await state.mountTransition();
      const listenerVals: string[] = [];
      const listener = () => listenerVals.push(state.transitionStore.transition);
      state.transitionStore.listeners.add(listener);
      state.batch(() => state.setTransition('local'));
      state.batch(() => state.clearTransition());
      state.transitionStore.listeners.delete(listener);
      // hygiene-ignore single-use -- Snapshot observer values before unmount and asynchronous timer completion.
      const observed = state.observerValues(id);
      await state.unmount(id);
      await new Promise((res) => setTimeout(res, 0));
      return {
        listenerValues: listenerVals,
        observed,
        transition: state.transitionStore.transition,
        busy: state.$transition.get(),
        listenersAfterUnmount: state.transitionStore.listeners.size,
      };
    });
    expect(vals.listenerValues).toEqual(['local', 'idle']);
    expect(vals.observed).toEqual(['idle', 'local', 'idle']);
    expect(vals.transition).toBe('idle');
    expect(vals.busy).toBe(false);
    expect(vals.listenersAfterUnmount).toBe(0);
  });

  // @terra-test-id docs.workspace.state.reset-editor-mounts
  // @terra-test-id docs.workspace.state.set-editor-mount
  // @terra-test-id docs.workspace.state.mount-match
  // @terra-test-id docs.workspace.state.mount-filter
  // @terra-test-id docs.workspace.state.mount-equality
  test('editor reporters map by route and kind, deduplicate, unmount, and reset', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/state-harness/');
    expect(
      await page.evaluate(() => {
        const state = (window as unknown as StateWindow).__docsState;
        state.resetEditorMounts('/guide', ['table:one', 'table:two']);
        state.setEditorMount('/other', 'wrong-route', true, 'table');
        state.setEditorMount('/guide', undefined, true, 'table');
        // hygiene-ignore single-use -- Read the mount registry before adding current-page editor mounts.
        const ignored = state.$editorMounts.get().mounted;
        state.setEditorMount('/guide', 'reporter-a', true, 'table');
        state.setEditorMount('/guide', 'reporter-a', true, 'table');
        state.setEditorMount('/guide', 'reporter-b', true, 'table');
        // hygiene-ignore single-use -- Snapshot mounted editors before removing one of them.
        const mounted = state.$editorMounts.get().mounted;
        state.setEditorMount('/guide', 'reporter-a', false, 'table');
        // hygiene-ignore single-use -- Snapshot remaining mount entries before resetting the registry.
        const remaining = state.$editorMounts.get().mounted;
        state.resetEditorMounts(undefined, ['callout:one']);
        state.setEditorMount('/guide', 'reporter-b', true, 'table');
        return { ignored, mounted, remaining, reset: state.$editorMounts.get() };
      }),
    ).toEqual({
      ignored: [],
      mounted: ['table:one', 'table:two'],
      remaining: ['table:two'],
      reset: { expected: ['callout:one'], mounted: [], path: null },
    });
  });
});
