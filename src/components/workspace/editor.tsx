/**
 * src/components/workspace/editor.tsx
 * Provides editable document state and shared editing surfaces for the Docs workspace.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { getDocsHostAdapter } from '../../lib/workspace/host-runtime.js';
import { uploadAssetChunked } from '../../lib/workspace/assets.js';
import { $surfaceReady, useTransitionState, clearTransition, useAtom, $editReadyPath, $editorMounts, $hydrating, $mode, $toolbar, transitionStore } from '../../lib/workspace/state.js';
import { actions } from '../../lib/runtime/action-proxy.js';
import { currLeafSrc } from '../../lib/runtime/leaf.js';
import { cn } from '../../lib/runtime/runtime.js';
import { isDocBody } from '../../lib/runtime/schema.js';
import { useEffect, useRef, useState, useMemo, useCallback, useContext, lazy } from 'react';
import { toast } from 'sonner';
import loadingImg from '../../assets/loading-boulder/loading-boulder.gif?url';

// COMPONENTS
import { EditStateCtx, EditorSurfaceCtx, TransitionCtx } from '../../lib/workspace/state.js';
import React from 'react';
import { ErrBoundary as DocsErrBoundary } from '@terra-symposium/boundaries/react';
import { Progress } from '@terra-symposium/styling/ui';

// TYPES
import type { Mode, DocBody, DocsPermissionLevel, Draft, EditorRefs, EditorSel, EditorSurface, ToolbarState, Sister } from '../../lib/types.js';
import type { ReactNode } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Shows Docs loading progress while expected editor blocks mount.
 *
 * @param className Optional classes added to the loading indicator.
 *
 * @return An accessible progress indicator with the Docs-owned loading illustration.
 */
export function Loader({ className }: { className?: string }): React.JSX.Element {
  const mounts = useAtom($editorMounts);
  return (
    <DocsErrBoundary name="Loader">
      <div
        aria-live="polite"
        aria-label="Loading document blocks"
        className={cn('flex size-full flex-col items-center justify-center gap-5 bg-primary-1', className)}
        data-docs-loading-overlay
        role="status"
      >
        <img alt="" src={loadingImg} className={cn('size-40 max-w-full object-contain grayscale contrast-150 mix-blend-color-burn dark:mix-blend-screen dark:invert')} />
        <Progress className="h-3 w-56" value={Math.max(8, mounts.expected.length ? (mounts.mounted.length / mounts.expected.length) * 100 : 0)} />
        <span className="sr-only">
          Loading document blocks: {mounts.mounted.length}/{mounts.expected.length}
        </span>
      </div>
    </DocsErrBoundary>
  );
}
/**
 * Coordinates route transitions with editor and viewer readiness before revealing document content.
 *
 * @param children Document surface rendered inside the transition shell.
 * @param className Additional classes applied to the outer transition container.
 * @param mode Current Docs surface mode used to match transitions to the mounted editor or viewer.
 * @param path Optional document path used to match the transition with editor readiness signals.
 * @param staticContent Whether already-rendered content should skip editor-mount readiness checks.
 *
 * @return A transition provider and content wrapper with a loading overlay until the surface is ready.
 */
export function TransitionShell({
  children,
  className,
  mode,
  path,
  staticContent = false,
}: {
  children: ReactNode;
  className?: string;
  mode: Mode | 'transitioning';
  path?: string;
  staticContent?: boolean;
}): React.JSX.Element {
  // STATE
  const container = useRef<HTMLDivElement | null>(null);
  const mounts = useAtom($editorMounts);
  const transition = useTransitionState();
  const pending = useRef(false);
  const reported = useRef(false);
  const [state, setState] = useState<{
    armed: boolean;
    loading: boolean;
    ready: boolean;
  }>(() => ({ armed: staticContent, loading: !staticContent, ready: staticContent }));

  // LIFECYCLE
  // Enforces the loading guard during cross-page transitions to prevent layout shifts.
  useEffect(() => {
    if (staticContent) {
      reported.current = false;
      pending.current = false;
      setState((p) => ({ ...p, armed: true, loading: false, ready: true }));
      return;
    }
    if (transition === 'idle') return;
    reported.current = false;
    pending.current = true;
    $editReadyPath.set(null);
    $surfaceReady.set(null);
    setState((p) => ({ ...p, armed: false, loading: true, ready: false }));
  }, [staticContent, transition]);
  useEffect(() => {
    if (mode === 'edit') return;
    setState((p) => (p.armed ? p : { ...p, armed: true }));
  }, [mode]);
  // A missing editor readiness event must not leave the document hidden without feedback.
  useEffect(() => {
    if (staticContent || !state.loading) return;
    let a = true;
    window.setTimeout(() => {
      if (!a || reported.current) return;
      reported.current = true;
      toast.error('Document blocks did not finish loading. The available content is shown below.');
      pending.current = false;
      clearTransition();
      setState((p) => ({ ...p, loading: false, ready: true }));
    }, 5000);
    return () => {
      a = false;
    };
  }, [state.loading, staticContent]);
  // Releases the layout lock once the internal editor or viewer confirms mounting.
  useEffect(() => {
    if (transition === 'idle' || !state.ready || pending.current) return;
    const tgt = transition === 'local' ? null : transition === 'p' ? '__pending__' : ((typeof transition === 'string' ? transition.slice(3) : '') as Mode | 'transitioning');
    if (tgt && tgt !== '__pending__' && tgt !== mode) return;
    const frames: number[] = [];
    frames.push(
      window.requestAnimationFrame(() => {
        frames.push(window.requestAnimationFrame(clearTransition));
      }),
    );
    return (): void => {
      frames.forEach((frame) => window.cancelAnimationFrame(frame));
    };
  }, [mode, state.ready, transition]);

  // SYNCHRONIZATION
  // Keeps the transition lock aligned with the structured editor lifecycle.
  useEffect(() => {
    if (staticContent) return;
    const root = container.current;
    if (!root) return;
    /**
     * Reconciles the loading overlay with transition, hydration, and editor-mount readiness.
     */
    const check = () => {
      const tgt = typeof transition === 'string' && transition.startsWith('to-') ? (transition.slice(3) as Mode) : (mode as Mode);
      const mounts = $editorMounts.get();
      const ready =
        $surfaceReady.get() === tgt &&
        $hydrating.get() === 0 &&
        (tgt !== 'edit' ||
          ($editReadyPath.get() === path &&
            mounts.path === path &&
            mounts.expected.length === mounts.mounted.length &&
            !!root.querySelector('[data-docs-body-editor][data-docs-editor-initialized="true"]')));
      if (ready) pending.current = false;
      setState((p) => (p.ready === ready && p.loading === !ready ? p : { ...p, ready, loading: !ready }));
    };
    // hygiene-ignore single-use -- Subscribe once during effect setup and retain those exact unsubscribers for cleanup.
    const stop = [$surfaceReady.listen(check), $editReadyPath.listen(check), $editorMounts.listen(check), $hydrating.listen(check)];
    check();
    return (): void => stop.forEach((unsubscribe) => unsubscribe());
  }, [mode, path, staticContent, transition]);
  // Restores cursor or scroll position globally once the shell unlocks.
  useEffect(() => {
    transitionStore.restore?.();
  }, [state.loading, state.ready, transition]);
  const setLoading = useCallback((l: boolean) => {
    setState((p) => (p.loading === l ? p : { ...p, loading: l }));
  }, []);
  const setSrcReady = useCallback((a: boolean): void => {
    setState((p) => (p.armed === a ? p : { ...p, armed: a }));
  }, []);
  const loading = !staticContent && (transition !== 'idle' || state.loading);

  // TRANSITION SHELL VIEW
  return (
    <DocsErrBoundary name="TransitionShell">
      <TransitionCtx.Provider value={useMemo(() => ({ setLoading, setSourceReady: setSrcReady }), [setLoading, setSrcReady])}>
        <div
          ref={container}
          suppressHydrationWarning
          className={cn('visible relative size-full min-w-0 max-w-none overflow-visible text-inherit print:m-0 print:h-auto print:min-h-0 print:w-full print:overflow-visible print:p-0', className)}
          data-docs-shell=""
          data-docs-mounted={mounts.mounted.length}
          data-docs-expected={mounts.expected.length}
          data-docs-mode={mode}
          data-loading={loading}
        >
          <div aria-hidden={loading ? 'true' : 'false'} className={loading ? 'hidden' : 'block'} data-docs-transition-content>
            {children}
          </div>
          {loading && <Loader className="absolute inset-0 z-10" />}
        </div>
      </TransitionCtx.Provider>
    </DocsErrBoundary>
  );
}
/**
 * Provides editable document state and save actions to nested Docs editor surfaces.
 *
 * @param children Editor surface rendered inside the provider.
 * @param content Initial structured document body.
 * @param desc Optional document description.
 * @param path Optional source path of the document.
 * @param permission Permissions controlling available editing actions.
 * @param pathname Current document route.
 * @param title Document title shown by the editor.
 * @param src Optional Markdown source for the document.
 *
 * @returns The editor provider and its nested content.
 */
export function EditProvider({
  children,
  content = [],
  description: desc = '',
  path,
  permission,
  pathname,
  title = 'Untitled',
  source: src = '',
}: {
  pathname: string;
} & {
  children?: ReactNode;
  content?: DocBody;
  description?: string;
  path?: string;
  permission: DocsPermissionLevel;
  source?: string;
  title?: string;
}): React.JSX.Element {
  // STATES
  const mode = useAtom($mode);
  const transition = useContext(TransitionCtx);
  const refs = useRef<EditorRefs>({
    blob: null,
    body: null,
    code: '',
    dirty: false,
    editor: null,
    lastMd: '',
    load: { ignoreInitialChange: false, pendingContent: '' },
    norm: { force: false, markdown: '', replay: false, structural: false },
    previews: new Map(),
    reparse: '',
    replacements: new Map(),
    route: { path, pathname },
    saved: '',
    selection: null,
    uploads: new Map(),
    version: null,
  });
  const saving = useRef(false);
  const srcEdited = useRef(false);
  const bodyEdited = useRef(false);
  const bodyInteracted = useRef(false);
  const markBodyInteraction = useCallback((): void => {
    bodyInteracted.current = true;
  }, []);
  const [err, setErr] = useState<string | null>(null);
  const [state, setState] = useState<{
    busy: string | null;
    dirty: boolean;
    draft: Draft;
    loaded: boolean;
    optimistic: boolean;
    version: number;
  }>({
    busy: null,
    dirty: false,
    draft: { content, description: desc, path: path || pathname, source: src, title },
    loaded: Boolean(content.length || !src),
    optimistic: false,
    version: 0,
  });
  const savedDraft = useRef<Draft>({ content, description: desc, path: path || pathname, source: src, title });
  const draftContent = isDocBody(state.draft.content) ? state.draft.content : [];
  const dirtyRef = useRef(state.dirty);
  dirtyRef.current = state.dirty;

  // INIT
  useEffect(() => {
    if (!(refs.current.route?.path !== path || refs.current.route?.pathname !== pathname) && (dirtyRef.current || bodyInteracted.current || srcEdited.current)) return;
    srcEdited.current = false;
    bodyEdited.current = false;
    bodyInteracted.current = false;
    refs.current.route = { path, pathname };
    savedDraft.current = { content, description: desc, path: path || pathname, source: src, title };
    setState((p) => ({
      ...p,
      draft: {
        ...p.draft,
        content,
        description: desc,
        path: path || pathname,
        source: src,
        title,
      },
      dirty: false,
      loaded: Boolean(content.length || !src),
      version: p.version + 1,
    }));
  }, [content, desc, path, pathname, src, title]);
  useEffect(() => {
    if (content.length || !src) return;
    let a = true;
    void actions.read.source.body({ source: src }).then(({ data: d, error: err }) => {
      if (!a) return;
      if (err || !d) {
        setErr(err instanceof Error ? err.message : 'Unable to convert source to document blocks.');
        setState((p) => ({ ...p, loaded: true }));
      } else if (isDocBody(d))
        setState((p) => ({
          ...p,
          draft: { ...p.draft, content: d },
          loaded: true,
        }));
      else {
        setErr('Converted source did not return valid document blocks.');
        setState((p) => ({ ...p, loaded: true }));
      }
    });
    return () => {
      a = false;
    };
  }, [content.length, src]);
  useEffect(() => {
    transition?.setSourceReady(Boolean(state.loaded || draftContent.length || !state.draft.source));
  }, [draftContent.length, state.draft.source, state.loaded, transition]);
  const update = useCallback((v: Partial<Draft>): void => {
    // A restored historical snapshot replaces both representations; remount the uncontrolled editor.
    setState((p) => ({ ...p, dirty: true, version: p.version + (v.content !== undefined && v.source !== undefined ? 1 : 0), draft: { ...p.draft, ...v } }));
  }, []);
  const setCode = useCallback((c: string): void => {
    srcEdited.current = true;
    setState((p) => (c === p.draft.source ? p : { ...p, dirty: true, draft: { ...p.draft, source: c } }));
  }, []);
  const save = useCallback(async (): Promise<void> => {
    const draft = state.draft;
    if (!draft.path || saving.current) return;
    saving.current = true;
    setState((p) => ({ ...p, busy: 'saving' }));
    try {
      const { data, error: err } = await actions.write.doc.save({
        description: draft.description,
        content: isDocBody(draft.content) ? draft.content : [],
        ...(srcEdited.current || (!bodyEdited.current && draft.source) ? { source: draft.source } : {}),
        path: draft.path,
        title: draft.title,
      });
      if (err || !data) throw err || new Error('Unable to save document.');
      srcEdited.current = false;
      bodyEdited.current = false;
      bodyInteracted.current = false;
      const saved = data as {
        content?: DocBody;
        source?: string;
      };
      savedDraft.current = {
        ...draft,
        ...(Array.isArray(saved.content) ? { content: saved.content } : {}),
        ...(typeof saved.source === 'string' ? { source: saved.source } : {}),
      };
      setState((p) => ({
        ...p,
        busy: null,
        dirty: false,
        draft: {
          ...p.draft,
          ...(Array.isArray(saved.content) ? { content: saved.content } : {}),
          ...(typeof saved.source === 'string' ? { source: saved.source } : {}),
        },
      }));
    } catch (err) {
      console.error('[Docs:save] failed', err);
      setState((p) => ({ ...p, busy: null }));
      toast.error(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      saving.current = false;
    }
  }, [state.draft]);

  // HELPERS
  const setMode = useCallback(
    async (n: Mode): Promise<void> => {
      if (n === 'edit') {
        const loadDraft = getDocsHostAdapter()?.loadDraft;
        const draftPath = state.draft.path || path || pathname;
        if (loadDraft && draftPath) {
          const hostedDraft = await loadDraft(draftPath);
          if (hostedDraft) {
            const hostedContent = Array.isArray(hostedDraft.content) ? (hostedDraft.content as DocBody) : [];
            savedDraft.current = {
              content: hostedContent,
              ...(hostedDraft.description !== undefined ? { description: hostedDraft.description } : {}),
              path: hostedDraft.path ?? draftPath,
              source: hostedDraft.source ?? '',
              title: hostedDraft.title ?? state.draft.title,
            };
            setState((p) => ({
              ...p,
              dirty: false,
              loaded: Boolean(hostedContent.length || !hostedDraft.source),
              draft: {
                ...p.draft,
                content: hostedContent,
                ...(hostedDraft.description !== undefined ? { description: hostedDraft.description } : {}),
                ...(hostedDraft.source !== undefined ? { source: hostedDraft.source } : {}),
                ...(hostedDraft.title !== undefined ? { title: hostedDraft.title } : {}),
              },
            }));
            $mode.set(n);
            return;
          }
        }
      }
      if (n === 'edit' && !draftContent.length && state.draft.source) {
        const { data, error: err } = await actions.read.source.body({
          source: state.draft.source,
        });
        if (err || !data) {
          setErr(err instanceof Error ? err.message : 'Unable to convert source to document blocks.');
          return;
        }
        if (!isDocBody(data)) {
          setErr('Converted source did not return valid document blocks.');
          return;
        }
        update({ content: data });
      }
      $mode.set(n);
    },
    [draftContent.length, state.draft.source, update],
  );
  const insert = useCallback(
    (m: string, r = false, s?: EditorSel | null): void => {
      void actions.read.source
        .body({ source: m })
        .then(({ data: d, error: err }) => {
          if (err || !d) {
            toast.error(err instanceof Error ? err.message : 'Unable to convert pasted Markdown.');
            return;
          }
          if (!isDocBody(d)) {
            toast.error('Converted Markdown did not return valid document blocks.');
            return;
          }
          update({
            content: !r && Boolean(s?.text?.trim()) && s?.text?.trim().length === (refs.current.body?.innerText.trim() || '').length ? d : [...draftContent, ...d],
          });
        })
        .catch((e) => toast.error(e instanceof Error ? e.message : 'Unable to convert pasted Markdown.'));
    },
    [draftContent, refs, update],
  );
  const controls = useMemo<ToolbarState>(
    () => ({
      applySearchText: setCode,
      busy: state.busy,
      dirty: state.dirty,
      discard: async () => {
        const draftPath = state.draft.path || path || pathname;
        const loadDraft = getDocsHostAdapter()?.loadDraft;
        const hostedDraft = loadDraft && draftPath ? await loadDraft(draftPath) : null;
        // hygiene-ignore single-use -- Snapshot the saved draft before scheduling a React functional state update; savedDraft.current may change before that updater runs.
        const resetDraft: Draft = hostedDraft
          ? {
              content: Array.isArray(hostedDraft.content) ? (hostedDraft.content as DocBody) : [],
              ...(hostedDraft.description !== undefined ? { description: hostedDraft.description } : {}),
              path: hostedDraft.path ?? draftPath,
              source: hostedDraft.source ?? '',
              title: hostedDraft.title ?? savedDraft.current.title,
            }
          : savedDraft.current;
        srcEdited.current = false;
        bodyEdited.current = false;
        bodyInteracted.current = false;
        setState((p) => ({ ...p, dirty: false, loaded: true, version: p.version + 1, draft: { ...p.draft, ...resetDraft } }));
      },
      insert,
      optimistic: state.optimistic,
      path: state.draft.path,
      permission,
      prettier: () => undefined,
      readSearchText: async () => state.draft.source,
      save: () => save(),
      setMode,
      toggleList: () => undefined,
    }),
    [insert, permission, save, setCode, setMode, state],
  );
  useEffect(() => {
    $toolbar.set(controls);
    return () => {
      $toolbar.set(null);
    };
  }, [controls]);
  const onBodyChange = useCallback((c: DocBody): void => {
    setState((p) => {
      if (JSON.stringify(p.draft.content) === JSON.stringify(c)) return p;
      if (bodyInteracted.current) {
        srcEdited.current = false;
        bodyEdited.current = true;
      }
      return {
        ...p,
        dirty: p.dirty || bodyInteracted.current,
        draft: {
          ...p.draft,
          content: c,
          ...(bodyInteracted.current ? { source: '' } : {}),
        },
      };
    });
  }, []);
  const attachFiles = useCallback(
    async (v: File[]): Promise<void> => {
      if (!path || !v.length) return;
      await Promise.all(v.map((f) => uploadAssetChunked(f, path)));
      toast.success(`${v.length} attachment${v.length === 1 ? '' : 's'} added.`);
    },
    [path],
  );

  // EDITOR PROVIDER VIEW
  return (
    <DocsErrBoundary name="Editable">
      <EditStateCtx.Provider
        value={useMemo(
          () => ({
            busy: state.busy,
            code: state.draft.source,
            draft: state.draft,
            dirty: state.dirty,
            loaded: state.loaded,
            mark: () => {
              setState((p) => ({ ...p, dirty: true }));
            },
            references: refs,
            save: () => void save(),
            setCode,
            setSrc: setCode,
            source: state.draft.source,
            update,
          }),
          [refs, save, setCode, state, update],
        )}
      >
        <EditorSurfaceCtx.Provider
          value={useMemo<EditorSurface>(
            () => ({
              controls,
              editor: state,
              insert,
              mode,
              markBodyInteraction,
              onBodyChange,
              onMdChange: setCode,
              onVisualError: (err) => {
                setErr(err instanceof Error ? err.message : String(err));
              },
              parseError: err,
              path,
              pathname,
              refs,
              save,
              setMode,
              attachFiles,
              uploadImage: async () => '',
            }),
            [attachFiles, controls, err, insert, mode, markBodyInteraction, onBodyChange, path, pathname, refs, save, setCode, setMode, state],
          )}
        >
          {children}
        </EditorSurfaceCtx.Provider>
      </EditStateCtx.Provider>
    </DocsErrBoundary>
  );
}

/**
 * Gets the Markdown source for a Docs value used in an attachment preview.
 *
 * @param content Markdown source or a Docs value containing Portable Text content.
 *
 * @return Existing Markdown or serialized Portable Text; returns a string value or empty text if serialization fails.
 */
export const attchPreviewSrc = (content: unknown): string => {
  try {
    return currLeafSrc(content);
  } catch {
    return typeof content === 'string' ? content : '';
  }
};
/**
 * Identifies text-based attachments that can be inspected in the Docs attachment browser.
 *
 * @param sis - Attachment records to normalize for the Docs editor.
 *
 * @return `true` when the attachment name, title, or path ends in a supported text extension.
 */
export const textAsset = (sis: Sister): boolean => {
  return [sis.name, sis.title, sis.path].some((c) => typeof c === 'string' && /\.(?:csv|json|log|md|mdx|text|txt|xml|ya?ml)(?:[?#].*)?$/i.test(c.trim()));
};
/**
 * Loads the shared editor only when Docs mounts its hydrated client surface.
 *
 *
 * @returns The lazily loaded content editor component.
 */
const LazyEditor = lazy(() => import('../docs/editor.js').then((module) => ({ default: module.ContentEditor })));

/** Hosts that already import the editor can render it without suspending on the same module. */
export const EditorComponent = React.createContext<React.ComponentType<React.ComponentProps<typeof LazyEditor>>>(LazyEditor);
