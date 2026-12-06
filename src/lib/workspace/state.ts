/**
 * src/lib/workspace/state.ts
 * Shared state, transitions, contexts, and surface readiness for Docs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { atom, map } from 'nanostores';
import { createContext, useEffect, useState, useSyncExternalStore } from 'react';
import { validateType } from '../runtime/runtime.js';

// TYPES
import type { EditorSel, EditorSurface, Mode, ToolbarState, Transition } from '../types.js';

/**
 * Subscribes a React component to a Nanostores-compatible value store.
 *
 * @param store Store exposing a current snapshot and a change subscription.
 *
 * @returns The current store value, kept in sync with subsequent notifications.
 */
// @terra-test-source docs.workspace.state.use-atom
export function useAtom<Value>(store: {
  /**
   * Returns the store's current snapshot for React's render cycle.
   *
   * @returns The current typed store value.
   */
  get(): Value;
  /**
   * Registers a callback for future store snapshots.
   *
   * @param listener Notification callback invoked after the stored value changes.
   *
   * @returns Function that removes this listener from the store.
   */
  subscribe(listener: (val: Value) => void): () => void;
}): Value {
  return useSyncExternalStore(
    // @terra-test-source docs.workspace.state.atom-subscribe
    (n) =>
      store.subscribe(
        // @terra-test-source docs.workspace.state.atom-notify
        () => {
          n();
        },
      ),
    // @terra-test-source docs.workspace.state.atom-snapshot
    () => store.get(),
    // @terra-test-source docs.workspace.state.atom-server-snapshot
    () => store.get(),
  );
}
/**
 * Loads and validates a JSON value from browser storage, falling back on inaccessible or invalid data.
 *
 * @param key Browser storage key to read.
 * @param fallback Value returned when storage is unavailable or validation fails.
 * @param valid Type guard that accepts only values safe for the caller to use.
 *
 * @returns The parsed value when it passes `valid`, otherwise `fallback`.
 */
// @terra-test-source docs.workspace.state.read-storage
function readStorage<T>(key: string, fallback: T, valid: (input: unknown) => input is T): T {
  if (validateType(['undefined'], globalThis.window)) return fallback;
  try {
    const v = window.localStorage.getItem(key);
    if (typeof v !== 'string') return fallback;
    try {
      const parsed = JSON.parse(v) as unknown;
      return valid(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  } catch {
    // @terra-test-source docs.workspace.state.read-storage-unavailable
    return fallback;
  }
}

/**
 * Writes a value to local storage when available.
 *
 * @param key - Local-storage key under which the serialized value should be saved.
 * @param v - Value to serialise.
 *
 * @remarks Write failures are swallowed because persistence should never block editing.
 */
// @terra-test-source docs.workspace.state.write-storage
function writeStorage(key: string, v: unknown): void {
  if (validateType(['undefined'], globalThis.window)) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(v));
  } catch {
    return;
  }
}
export const $mode = atom<Mode>(
  readStorage(
    'docs-mode',
    'view',
    // @terra-test-source docs.workspace.state.mode-valid
    (i): i is Mode => ['view', 'edit', 'attachments'].includes(i as string),
  ),
);
/**
 * Shares the active leaf title across Docs surfaces.
 */
export const $leafTitle = atom<{ path: string; title: string } | null>(null);
/**
 * Global transition flag for docs navigation and mutations.
 *
 * @returns A boolean atom.
 *
 * @remarks This lets the UI disable inputs while a transition is active.
 */
export const $transition = atom<boolean>(false);
/**
 * Current toolbar state.
 *
 * @returns A nullable toolbar atom.
 *
 * @remarks The toolbar is controlled centrally so overlays can share the same focus state.
 */
export const $toolbar = atom<ToolbarState | null>(null);
/**
 * Hydration counter for docs editor widgets.
 *
 * @returns A numeric atom tracking hydration depth.
 *
 * @remarks This is used to delay interactions until the editor tree is ready.
 */
export const $hydrating = atom<number>(0);
/**
 * Surface readiness state for docs editing.
 *
 * @returns A nullable mode atom.
 *
 * @remarks The value flips once the interactive surface is available.
 */
export const $surfaceReady = atom<Mode | null>(null);
export const $editReadyPath = atom<string | null>(null);
/**
 * Shared cursor state so toolbar focus can preserve the last insertion point visibly.
 */
export const $cursor = atom<EditorSel | null>(null);
/**
 * Persisted caret snapshot used for the simulated cursor overlay when focus leaves the editor.
 */
export const $cursorGhost = atom<EditorSel | null>(null);
/**
 * Linear caret bookmark used to simulate the visible cursor without relying on DOM focus.
 */
export const $cursorTrack = atom<
  | /* Describes a cursor track type. */ (Pick<EditorSel, 'box' | 'collapsed' | 'visible'> & {
      anchor: number;
      focus: number;
      range: [number, number];
    })
  | null
>(null);
/**
 * Cursor position snapshot for the docs editor.
 *
 * @returns A nullable cursor atom.
 *
 * @remarks This duplicates the visible cursor state for consumers that need direct position access.
 */
export const $cursorPosition = atom<EditorSel | null>(null);
/**
 * Unsaved docs draft flags.
 *
 * @returns A map store keyed by document id.
 *
 * @remarks This store only tracks presence, not draft content.
 */
export const $unsavedDrafts = map<Record<string, boolean>>({});
/**
 * In-memory docs draft cache.
 *
 * @returns A map of draft payloads and metadata.
 *
 * @remarks This cache is process-local and intentionally not persisted.
 */
export const memoryDrafts = new Map<
  string,
  { source: string; draft: unknown; metadata: unknown }
>();
/**
 * Sidebar visibility state for the docs editor.
 *
 * @returns A persisted boolean atom.
 *
 * @remarks The default keeps the sidebar open for discoverability.
 */
export const $sidebar = atom<boolean>(
  readStorage(
    'docs-sidebar-open',
    true,
    // @terra-test-source docs.workspace.state.sidebar-valid
    (i): i is boolean => validateType(['boolean'], i),
  ),
);

// HELPERS
if (!validateType(['undefined'], globalThis.window)) {
  $sidebar.listen(
    // @terra-test-source docs.workspace.state.sidebar-persist-listener
    (v) => {
      writeStorage('docs-sidebar-open', v);
    },
  );
  $mode.listen(
    // @terra-test-source docs.workspace.state.mode-persist-listener
    (v) => {
      writeStorage('docs-mode', v);
    },
  );
  $cursor.listen(
    // @terra-test-source docs.workspace.state.cursor-ghost-listener
    (v) => {
      if (v) $cursorGhost.set(v);
    },
  );
}

/*//////////////////////////////////////////////////
TRANSITION SYSTEM
//////////////////////////////////////////////////*/

/**
 * Shared transition store for docs UI coordination.
 *
 * @returns transition store object.
 *
 * @remarks This is kept as a plain object so listeners can subscribe without extra abstractions.
 */
export const transitionStore = {
  transition: 'idle' as Transition,
  restore: null as (() => void) | null,
  listeners: new Set<() => void>(),
};

/**
 * Sets the active docs transition state.
 *
 * @param transition - Next transition state.
 *
 * @remarks The boolean store mirrors the non-idle state for simpler UI consumers.
 */
// @terra-test-source docs.workspace.state.set-transition
export function setTransition(transition: Transition): void {
  transitionStore.transition = transition;
  $transition.set(transition !== 'idle');
  transitionStore.listeners.forEach(
    // @terra-test-source docs.workspace.state.transition-subscriber
    (l) => {
      l();
    },
  );
}

/**
 * Clears the active docs transition state.
 *
 *
 * @remarks Idle is the only state that leaves the transition flag unset.
 */
// @terra-test-source docs.workspace.state.clear-transition
export function clearTransition(): void {
  if (transitionStore.transition === 'idle') return;
  setTransition('idle');
}

/**
 * Subscribes to the current docs transition state.
 *
 * @return use Transition State.
 *
 * @remarks This is used by components that need to react to local mutation states.
 */
// @terra-test-source docs.workspace.state.use-transition-state
export function useTransitionState(): Transition {
  const [transition, setTransitionState] = useState(transitionStore.transition);
  useEffect(
    // @terra-test-source docs.workspace.state.transition-effect
    () => {
      /**
       * Refreshes the hook snapshot after the transition store notifies subscribers.
       */
      // @terra-test-source docs.workspace.state.notify-listener
      const update = (): void => {
        setTransitionState(transitionStore.transition);
      };
      transitionStore.listeners.add(update);
      return (
        // @terra-test-source docs.workspace.state.transition-cleanup
        (): void => {
          transitionStore.listeners.delete(update);
        }
      );
    },
    [],
  );
  return transition;
}

/**
 * Shared editor transition context.
 *
 * @returns transition context object.
 *
 * @remarks The provider keeps layout and loading overlays in sync.
 */
export const TransitionCtx = createContext<{
  setSourceReady: (ready: boolean) => void;
  setLoading: (loading: boolean) => void;
} | null>(null);
// @terra-test-source docs.workspace.state.transition-context-ready-type
// @terra-test-source docs.workspace.state.transition-context-loading-type
export const EditStateCtx = createContext<{
  busy: string | null;
  code: string;
  draft: import('../types.js').Draft;
  dirty: boolean;
  loaded?: boolean;
  // @terra-test-source docs.workspace.state.edit-context-mark-type
  mark?: () => void;
  references?: import('react').MutableRefObject<import('../types.js').EditorRefs>;
  // @terra-test-source docs.workspace.state.edit-context-set-src-type
  setSrc?: (val: string) => void;
  source?: string;
  // @terra-test-source docs.workspace.state.edit-context-save-type
  save: (code?: string, opts?: { force?: boolean; format?: boolean }) => void;
  // @terra-test-source docs.workspace.state.edit-context-set-code-type
  setCode: (val: string) => void;
  // @terra-test-source docs.workspace.state.edit-context-update-type
  update: (patch: Partial<import('../types.js').Draft>) => void;
} | null>(null);
/**
 * Context for the docs editor surface.
 *
 * @returns surface context object.
 *
 * @remarks This lets nested components reach the active editor surface without prop drilling.
 */
export const EditorSurfaceCtx = createContext<EditorSurface | null>(null);
export const $editorMounts = atom<{ expected: string[]; mounted: string[]; path: string | null }>({
  expected: [],
  mounted: [],
  path: null,
});
const assignments = new Map<string, string>();

/**
 * Clears reporter associations and resets the expected and mounted block IDs for a new route.
 *
 * @param path Route path that owns the next editor surface, if known.
 * @param expected Block IDs expected to report their mounted state on that route.
 */
// @terra-test-source docs.workspace.state.reset-editor-mounts
export function resetEditorMounts(path: string | undefined, expected: string[]): void {
  assignments.clear();
  $editorMounts.set({ expected, mounted: [], path: path || null });
}

/**
 * Associates a mounted editor reporter with its expected block ID, then updates the route's mount state.
 *
 * @param path Route currently rendering the editor block.
 * @param reporter Stable reporter ID emitted by the mounted editor block.
 * @param mounted Whether the reporter is entering or leaving the mounted set.
 * @param kind Optional block kind used to match an unassigned expected ID.
 */
// @terra-test-source docs.workspace.state.set-editor-mount
export function setEditorMount(
  path: string | undefined,
  reporter: string | undefined,
  mounted: boolean,
  kind?: string,
): void {
  if (!path || !reporter) return;
  const state = $editorMounts.get();
  if (state.path !== path) return;
  if (mounted && !assignments.has(reporter)) {
    const id = kind
      ? state.expected.find(
          // @terra-test-source docs.workspace.state.mount-match
          (v) => v.startsWith(`${kind}:`) && !state.mounted.includes(v),
        )
      : reporter;
    if (!id || !state.expected.includes(id)) return;
    assignments.set(reporter, id);
  }
  const id = assignments.get(reporter) || reporter;
  if (!mounted) assignments.delete(reporter);
  const n = mounted
    ? [...new Set([...state.mounted, id])]
    : state.mounted.filter(
        // @terra-test-source docs.workspace.state.mount-filter
        (v) => v !== id,
      );
  if (
    n.length !== state.mounted.length ||
    n.some(
      // @terra-test-source docs.workspace.state.mount-equality
      (v, i) => v !== state.mounted[i],
    )
  )
    $editorMounts.set({ ...state, mounted: n });
}
