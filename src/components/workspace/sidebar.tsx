/**
 * src/components/workspace/sidebar.tsx
 * Renders Docs navigation, workspace actions, and related sidebar dialogs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { getDocsHostAdapter } from '../../lib/workspace/host-runtime.js';
import { components } from '../../lib/docs/custom-components.js';
import { uploadAssetChunked } from '../../lib/workspace/assets.js';
import { document } from '../../lib/workspace/editor-dom.js';
import { runMutation } from '../../lib/workspace/mutations.js';
import { navigateDocs as navDocs } from '../../lib/workspace/navigation.js';
import {
  $unsavedDrafts,
  memoryDrafts,
  useAtom,
  $mode,
  $transition,
  $leafTitle,
} from '../../lib/workspace/state.js';
import {
  extractAllNodeIds,
  getStableKey,
  isIndexFile,
  sanitizeName,
  getSiblings,
  parseDocsRoute,
} from '../../lib/workspace/tree.js';
import { actions } from '../../lib/runtime/action-proxy.js';
import { currLeafSrc } from '../../lib/runtime/leaf.js';
import { cn, notify, createTrace, errorMessage } from '../../lib/runtime/runtime.js';
import {
  bName,
  cTitle,
  dirname,
  docsPath,
  docsRootPath,
  toNodeLabel,
  toPaths,
  isDocsPath,
  buildRoute,
} from '../../lib/runtime/shared.js';
import { getHue } from '@terra-symposium/styling';
import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { toast } from 'sonner';

// COMPONENTS
import {
  Empty,
  Button,
  CtxMenu,
  CtxMenuContent,
  CtxMenuTrigger,
  SidebarMenu,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MappedFormFields,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectVal,
  Textarea,
  AlertError,
  Avatar,
  AvatarFallback,
  AvatarImg,
  Separator,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  Slider,
  Spinner,
} from '@terra-symposium/styling/ui';
import * as HygieneRegex from '../../lib/regex.mjs';
import {
  Add,
  ArrowUpRight,
  Box,
  Doc,
  Download,
  Edit,
  Link as AttchsLinkIcon,
  MagicWand,
  TrashCan,
  Catalog,
  Image,
  LogoYoutube,
  Upload,
  ArrowLeft,
  Search,
  ColorPalette,
} from '@carbon/icons-react';
import React from 'react';
import { TsDocsSelect } from '../docs/blocks/index.js';
import { ErrBoundary as DocsErrBoundary } from '@terra-symposium/boundaries/react';
import { ExportDialog } from './export.js';
import { Menu, TreeComponent } from './tree.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';

// TYPES
import type { JSX } from 'react';
import type { DocsHostUser } from '../../lib/types.js';
import type {
  ActionRes,
  TreeMenuAction,
  DragState,
  Leaf,
  Md,
  ReorderDropState,
  Tree,
  DocsExportOpts,
  AttchType,
  Sister,
  Branch,
  DelTgt,
  PromptState,
  ExportTgt,
  ManageAttTgt,
  AssetTgt,
} from '../../lib/types.js';
import type { PDFDocument, PDFImage } from 'pdf-lib';

/*//////////////////////////////////////////////////
SIDEBAR NAVIGATION
//////////////////////////////////////////////////*/

/**
 * Reads the typed detail payload from a DOM event.
 *
 * @param e - DOM event carrying the custom payload.
 *
 * @return The event detail payload.
 */
const eDetail = <T,>(e: Event): T => (e as CustomEvent<T>).detail;
/**
 * Reads the latest Markdown source from the content model for sidebar preview state.
 *
 * @param content - Docs content used to derive the sidebar structure.
 *
 * @return The source text, or an empty string when the model has no text content.
 */
const sidebarLatestContent = (content: Md['content']): string => {
  if (typeof content === 'string') return content;
  return Array.isArray(content) ? currLeafSrc(content) : '';
};

/**
 * Dialog implementations assigned below for the sidebar's typed component registry.
 */
const SidebarComps = {} as {
  PromptDialog: (props: {
    state: PromptState;
    setState: (v: PromptState) => void;
    disabled: boolean;
  }) => JSX.Element | null;
  DeleteDialog: (props: {
    tgt: DelTgt;
    setTgt: (v: DelTgt) => void;
    onConfirm: () => void;
    disabled: boolean;
  }) => JSX.Element | null;
};
// Sidebar dialogs
SidebarComps.PromptDialog =
  /**
   * Prompts for a new sidebar operation and reports the user's choice to the owning component.
   *
   * @param s Current prompt details, or `null` when no prompt should be shown.
   * @param setS Updates the prompt state after a save or cancel action.
   * @param disabled Whether the enclosing sidebar operation currently blocks dialog actions.
   *
   * @return The prompt dialog while a prompt is active, or `null` when no prompt is open.
   */
  function PromptDialog({
    state: s,
    setState: setS,
    disabled,
  }: {
    state: PromptState;
    setState: (v: PromptState) => void;
    disabled: boolean;
  }): JSX.Element | null {
    if (!s) return null;
    return (
      <Dialog
        open={s.open}
        onOpenChange={(o) => {
          if (!o) {
            s.onCancel?.();
            setS(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{s.title}</DialogTitle>
            <DialogDescription>
              {s.description || `Enter a new ${s.label.toLowerCase()}.`}
            </DialogDescription>
          </DialogHeader>
          <MappedFormFields
            className="py-4"
            fieldClassName="gap-0"
            fields={[
              {
                id: 'sidebar-prompt-input',
                label: s.label,
                labelClassName: 'sr-only',
                control: (
                  <Input
                    id="sidebar-prompt-input"
                    autoFocus
                    aria-label={s.label}
                    value={s.value}
                    onChange={(e) => {
                      setS({ ...s, value: e.target.value });
                    }}
                    className="w-full focus:ring-0"
                    disabled={disabled}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (s.value.trim()) {
                          s.onSave(s.value.trim());
                          setS(null);
                        }
                      }
                    }}
                  />
                ),
              },
            ]}
          />
          <DialogFooter>
            <Button
              disabled={disabled || !s.value.trim()}
              onClick={() => {
                if (s.value.trim()) {
                  s.onSave(s.value.trim());
                  setS(null);
                }
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };
SidebarComps.DeleteDialog =
  /**
   * Confirms deletion of the selected page, group, or section before invoking the caller's action.
   *
   * @param tgt Page, group, or section selected for deletion, or `null` when the dialog is closed.
   * @param setTgt Clears the selected target when the user cancels the dialog.
   * @param onConfirm Performs the deletion after the user confirms.
   * @param disabled Whether the enclosing operation currently blocks deletion.
   *
   * @return The confirmation dialog while a target is selected, or `null` otherwise.
   */
  function DeleteDialog({
    tgt,
    setTgt,
    onConfirm,
    disabled,
  }: {
    tgt: DelTgt;
    setTgt: (v: DelTgt) => void;
    onConfirm: () => void;
    disabled: boolean;
  }): JSX.Element | null {
    if (!tgt) return null;
    return (
      <Dialog
        open={!!tgt}
        onOpenChange={(o) => {
          if (!o) setTgt(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {tgt.kind === 'leaf' ? 'leaf' : tgt.kind === 'branch' ? 'branch' : 'tree'}?
            </DialogTitle>
            <DialogDescription>
              Delete <code>{tgt.title || tgt.path}</code>{' '}
              {tgt.kind !== 'leaf' ? ' and its nested docs.' : '.'} This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={disabled}
              onClick={() => {
                onConfirm();
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Coordinates the Docs sidebar's route selection, navigation tree, dialogs, and user actions.
 *
 * @param items Navigation tree supplied by the Docs host.
 * @param pathname Browser path used to determine the active section and document.
 * @param permission Read or write capability granted to the current viewer.
 * @param userData Signed-in user details displayed in the sidebar, or `null` if signed out.
 * @param siteTitle Optional site name shown above sidebar navigation.
 * @param siteDesc Optional short description shown below the site name.
 * @param homePath Host route used for links back to the site's root.
 * @param sidebarAttrs Additional sidebar attributes and focus handlers forwarded to the root component.
 *
 * @return The Docs sidebar and its navigation controls for the active host route.
 */
// hygiene-ignore single-use -- Exported for the hosted workspace module, which composes this sidebar boundary with the document surface.
export function Nav({
  docs: items,
  pathname,
  permission,
  userData,
  siteTitle = 'Terra Symposium',
  siteDescription: siteDesc,
  homePath = '/',
  ...sidebarAttrs
}: {
  docs: Tree[];
  pathname: string;
  permission: import('../../lib/types.js').DocsPermissionLevel;
  userData?: DocsHostUser | null | undefined;
  siteTitle?: string | undefined;
  siteDescription?: string | undefined;
  homePath?: string | undefined;
}): JSX.Element {
  // STATES
  const leafTitle = useAtom($leafTitle);
  const curMode = useAtom($mode);
  const transitioning = useAtom($transition);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dState, setDState] = useState<ReorderDropState | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  // MANY-TO-MANY ROUTE ANCHOR
  // Resolve the first route segment as the active section because leaves and groups can have multiple parents.
  const [cPathname, setCPathname] = useState(() => parseDocsRoute(pathname || '').pathname);
  const urlIds = useMemo(() => parseDocsRoute(cPathname), [cPathname]);
  const [viewedSecId, setViewedSecId] = useState<string | null>(
    () => parseDocsRoute(pathname || '').sectionId || null,
  );
  const [sectionOpen, setSectionOpen] = useState(false);
  const [tree, setTree] = useState(items);
  const prevTree = useRef(items);
  const [selLeaves, setSelLeaves] = useState<string[]>([]);
  const [lastSel, setLastSel] = useState<string | null>(null);

  // DIALOG STATES
  const [manageAttTgt, setManageAttTgt] = useState<ManageAttTgt>(null);
  const [exportTgt, setExportTgt] = useState<ExportTgt>(null);
  const [assetTgt, setAssetTgt] = useState<AssetTgt>(null);
  const [assetDialogOpen, setAssetDialogOpen] = useState(false);
  const [assetBusy, setAssetBusy] = useState(false);
  const [assetComp, setAssetComp] = useState(
    components.find((c) => c.name !== 'Leaf' && c.name !== 'Visualize')?.name ??
      components[0]?.name ??
      '',
  );
  const [hueDlg, setHueDlg] = useState<{
    open: boolean;
    hue: number;
    section: Tree;
  } | null>(null);
  const [inputDlg, setInputDlg] = useState<PromptState>(null);
  const [delTgt, setDelTgt] = useState<DelTgt>(null);

  // INJECT TRIPWIRE TO CATCH STATE THRASHING
  const navTripwireTrackedVars = {
    curMode,
    transitioning,
    creating,
    loading,
    drag,
    dState,
    hovered,
    cPathname,
    urlSectionId: urlIds.sectionId,
    viewedSecId,
    sectionOpen,
    treeHash: tree.length,
    selLeavesCount: selLeaves.length,
    lastSel,
    manageAttTgtScope: manageAttTgt?.scope,
    exportTargetPresent: !!exportTgt,
    assetTargetPresent: !!assetTgt,
    hueDlgOpen: hueDlg?.open,
    inputDlgOpen: inputDlg?.open,
    delTargetPresent: !!delTgt,
  };
  const navTripwireNow = performance.now();
  const navTripwireRenders = useRef(0);
  const navTripwirePrevVars = useRef(navTripwireTrackedVars);
  const navTripwireWindowStart = useRef(navTripwireNow);
  if (navTripwireNow - navTripwireWindowStart.current > 500) {
    navTripwireWindowStart.current = navTripwireNow;
    navTripwireRenders.current = 0;
  }
  navTripwireRenders.current++;
  if (navTripwireRenders.current > 50) {
    const navTripwireDiff: Record<
      string,
      {
        old: unknown;
        new: unknown;
      }
    > = {};
    for (const key of Object.keys(
      navTripwireTrackedVars,
    ) as (keyof typeof navTripwireTrackedVars)[])
      if (navTripwireTrackedVars[key] !== navTripwirePrevVars.current[key])
        navTripwireDiff[key] = {
          old: navTripwirePrevVars.current[key],
          new: navTripwireTrackedVars[key],
        };
    console.error(`🚨 [TRIPWIRE TRIGGERED] Infinite Loop in Nav 🚨`);
    console.error(
      `Detected 50 renders in rapid succession. Average delta: ${(navTripwireNow - navTripwireWindowStart.current).toFixed(2)}ms`,
    );
    console.error(
      'State Differences (What is causing the thrash):',
      JSON.stringify(navTripwireDiff),
    );
    console.trace(`Trace for Nav infinite loop`);
    throw new Error(`Render Tripwire killed infinite loop in Nav. Check console for state diffs.`);
  }
  navTripwirePrevVars.current = navTripwireTrackedVars;
  // Keep both the active tree route and section selector aligned with host
  // navigation. Repository adapters can route every page through `/#id`, so
  // parsing the cached cPathname can temporarily resolve the previous section.
  // Resolve the incoming pathname itself before updating both pieces of state.
  useEffect(() => {
    const currRoute = parseDocsRoute(pathname || '');
    setCPathname(currRoute.pathname);
    if (currRoute.sectionId) setViewedSecId(currRoute.sectionId);
  }, [pathname]);
  const sects = useMemo(() => {
    let s = Array.isArray(tree) ? tree.filter((d): d is Branch => d.type === 'branch') : [];
    // 1. Deduplicate by origName to prevent React key collisions and redundant entries
    const uniqueMap = new Map<string, Branch>();
    s.forEach((n) => {
      if (!uniqueMap.has(n.origName)) uniqueMap.set(n.origName, n);
    });
    s = Array.from(uniqueMap.values());
    // 2. Filter out top-level nodes that are actually children of another top-level node.
    // (This happens if the API returns explicit warrants for both a tree and its inner branch).
    const nestedBranchIds = new Set<string>();
    s.forEach((n) => {
      if (n.children)
        (
          /**
           * Collects nested branch IDs so child groups are not duplicated as top-level sections.
           *
           * @param children Child navigation nodes under the current section.
           *
           * @return Nothing; branch IDs are added to `nestedBranchIds` during traversal.
           */
          function walk(children: Tree[]) {
            children.forEach((c) => {
              if (c.type === 'branch') {
                nestedBranchIds.add(c.origName);
                if (c.children) walk(c.children);
              }
            });
          }
        )(n.children);
    });
    s = s.filter((n) => !nestedBranchIds.has(n.origName));
    if (
      /**
       * SIMULATED SECTION WRAPPER
       *
       * If a user accesses a group directly (e.g., via granular permission /docs/{groupId}/{leafId}),
       * the nav tree will return Groups as the top-level branches instead of Sections.
       * The sidebar structurally expects Sections at the top level. We intercept this and wrap
       * the Groups in a simulated "Shared Context" Section to render the tree seamlessly.
       */ s.length > 0 &&
      s.every((b) => b.children?.every((c) => c.type === 'leaf')) &&
      s[0]?.origName !== urlIds.sectionId
    )
      s = [
        {
          type: 'branch',
          origName: urlIds.sectionId,
          permission: 'read',
          simulated: true,
          title: s[0]?.title || 'Shared Context',
          url: docsPath(urlIds.sectionId),
          children: s,
        },
      ];
    if (s.length === 0 && permission === 'write')
      s.push({
        type: 'branch',
        origName: 'new-section',
        permission: 'read',
        simulated: true,
        url: docsPath('new-section'),
        children: [
          {
            type: 'leaf',
            origName: 'index',
            path: 'index.mdx',
            url: docsRootPath(),
            permission: 'read',
            title: 'Untitled',
            fileType: 'mdx',
          },
        ],
      });
    return s;
  }, [tree, permission, urlIds.sectionId]);
  const sectsMap = useMemo(() => {
    const map = new Map<string, Branch>();
    for (const s of sects) map.set(s.origName, s);
    return map;
  }, [sects]);
  const aViewed = useMemo(() => {
    if (viewedSecId) {
      const match = sectsMap.get(viewedSecId);
      if (match) return match;
    }
    if (urlIds.sectionId) {
      const fallback = sectsMap.get(urlIds.sectionId);
      if (fallback) return fallback;
    }
    return sects[0];
  }, [sects, sectsMap, viewedSecId, urlIds.sectionId]);
  const sidebarTreeMatchesPage = aViewed?.origName === urlIds.sectionId;
  const children = useMemo(() => {
    return aViewed?.type === 'branch' ? aViewed.children : [];
  }, [aViewed]);

  // INIT / MOUNT
  useEffect(() => {
    if (JSON.stringify(items) !== JSON.stringify(prevTree.current)) {
      setTree(items);
      prevTree.current = items;
    }
  }, [items]);
  const refreshTree = useCallback(async (): Promise<void> => {
    try {
      const { data, error: err } = (await actions.read.doc.list({
        type: 'nav',
        pathname: docsRootPath(),
        full: true,
      })) as ActionRes<Tree[]>;
      if (!err && Array.isArray(data) && data.length !== 0) setTree(data);
    } catch (err) {
      console.error('[DEBUG:Sidebar] refreshTree err: ', err);
    }
  }, []);
  useEffect(() => {
    // Match normalized paths first, then use a unique basename to sync the saved leaf title.
    if (leafTitle?.path)
      setTree((nodes) => {
        /**
         * Normalizes stored paths before matching a local title update.
         *
         * @param value Host path, storage path, or route fragment.
         *
         * @return A slash-delimited path without draft markers, extensions, or query fragments.
         */
        const cPath = (val: string): string =>
          val
            .replace(/\\/g, '/')
            .split(HygieneRegex.REGEX_PATTERN_REGEX_4(), 1)[0]!
            .replace(HygieneRegex.REGEX_DRAFTS_REGEX(), '')
            .replace(HygieneRegex.REGEX_MD_MDX_PDF_I_REGEX(), '')
            .replace(HygieneRegex.REGEX_G_REGEX_35(), '');
        const tgtPath = cPath(leafTitle.path);
        const tgtBasename = tgtPath.split('/').at(-1)?.toLowerCase() ?? '';
        let basenameCount = 0;
        const basenameCandidates = [...nodes];
        while (basenameCandidates.length > 0 && basenameCount < 2) {
          const node = basenameCandidates.pop()!;
          if (node.type === 'leaf')
            basenameCount += Number(
              cPath(node.path || '')
                .split('/')
                .at(-1)
                ?.toLowerCase() === tgtBasename,
            );
          else if (node.children) for (const child of node.children) basenameCandidates.push(child);
        }
        // Many repository documents are named index.md. A basename fallback
        // would rename every such leaf, so only allow it for a unique filename.
        const updated: Tree[] = [];
        const updateFrames: { source: Tree[]; target: Tree[]; index: number }[] = [
          { source: nodes, target: updated, index: 0 },
        ];
        while (updateFrames.length > 0) {
          const frame = updateFrames[updateFrames.length - 1]!;
          if (frame.index >= frame.source.length) {
            updateFrames.pop();
            continue;
          }
          const n = frame.source[frame.index++]!;
          if (n.type === 'leaf') {
            const nodePath = n.path || '';
            const normNodePath = cPath(nodePath);
            if (
              nodePath === leafTitle.path ||
              n.origName === leafTitle.path ||
              normNodePath === tgtPath ||
              (tgtBasename !== 'index' &&
                tgtBasename !== '' &&
                basenameCount === 1 &&
                normNodePath.split('/').at(-1)?.toLowerCase() === tgtBasename)
            ) {
              frame.target.push({ ...n, title: leafTitle.title });
            } else frame.target.push(n);
            continue;
          }
          if (n.type === 'branch' && n.children) {
            const children: Tree[] = [];
            frame.target.push({ ...n, children });
            updateFrames.push({ source: n.children, target: children, index: 0 });
            continue;
          }
          frame.target.push(n);
        }
        return updated;
      });
  }, [leafTitle]);
  useEffect(() => {
    const ES = [
      {
        handler: (e: Event): void => {
          /* Basic draft details utilized by sidebar renaming and drafting events. */
          const d = eDetail<
            ({ path: string; title: string } & { nfilepath: string; pathname: string }) & {
              isActive?: boolean;
            }
          >(e);
          if (!d?.path || !d.nfilepath) return;
          createTrace(
            'DOCS:shared',
            (() => {
              const origin = globalThis.location?.origin ?? '';
              const isDevelopmentOrigin = getDocsHostAdapter()?.isDevelopmentOrigin;
              if (isDevelopmentOrigin) return isDevelopmentOrigin(String(origin));
              try {
                const host = new URL(origin).hostname;
                return host === 'localhost' || host === '127.0.0.1' || host === '::1';
              } catch {
                return false;
              }
            })(),
          )('rename.start', { next: d.nfilepath, previous: d.path });
          setTree((curr) => {
            const renamed: Tree[] = [];
            const pending: {
              source: Tree[];
              target: Tree[];
              index: number;
            }[] = [{ source: curr, target: renamed, index: 0 }];
            while (pending.length > 0) {
              const frame = pending[pending.length - 1]!;
              if (frame.index >= frame.source.length) {
                pending.pop();
                continue;
              }
              const n = frame.source[frame.index++]!;
              if (n.type === 'leaf' && n.path === d.path) {
                frame.target.push({
                  ...n,
                  path: d.nfilepath,
                  title: d.title ?? n.title,
                  url: docsPath(
                    d.nfilepath
                      .replace(HygieneRegex.REGEX_PATTERN_REGEX_6(), '')
                      .replace(HygieneRegex.REGEX_MD_MDX_I_REGEX_2(), '')
                      .replace(HygieneRegex.REGEX_INDEX_I_REGEX(), ''),
                  ),
                });
                continue;
              }
              if (n.type === 'branch') {
                const children: Tree[] = [];
                frame.target.push({ ...n, children });
                pending.push({ source: n.children ?? [], target: children, index: 0 });
                continue;
              }
              frame.target.push(n);
            }
            return renamed;
          });
          if (d.isActive) setCPathname(parseDocsRoute(d.pathname).pathname);
        },
        type: 'docs:rename',
      },
      {
        handler: (e: Event): void => {
          const d = eDetail<{ url?: string; pathname?: string }>(e);
          if (d?.url || d?.pathname)
            setCPathname(parseDocsRoute(d.url || d.pathname || '').pathname);
        },
        type: 'docs:navigate',
      },
    ];
    ES.forEach(({ type: t, handler: h }) => {
      document.addEventListener(t, h);
    });
    return () => {
      ES.forEach(({ type: t, handler: h }) => {
        document.removeEventListener(t, h);
      });
    };
  }, []);
  const findActiveLeaf = useCallback((v: Tree[], t: string): Leaf | null => {
    for (const n of v) {
      if (n.type === 'leaf' && n.url === t) return n;
      if (n.type === 'branch' && n.children) {
        const found = findActiveLeaf(n.children, t);
        if (found) return found;
      }
    }
    return null;
  }, []);

  // MULTI-SELECT HANDLERS
  const handleSelect = useCallback(
    (v: string, i: boolean, r: boolean) => {
      setSelLeaves((s) => {
        if (r) {
          const anchor = lastSel || findActiveLeaf(tree, cPathname)?.path;
          if (anchor) {
            const allLeaves: string[] = [];
            (
              /**
               * Collects leaf paths in the same order they appear in the navigation tree.
               *
               * @param nodes Navigation nodes to traverse.
               *
               * @return Nothing; each discovered leaf path is appended to `allLeaves`.
               */
              function walk(nodes: Tree[]) {
                nodes.forEach((n) => {
                  if (n.type === 'leaf' && n.path) allLeaves.push(n.path);
                  if (n.type === 'branch' && n.children) walk(n.children);
                });
              }
            )(tree);
            const i1 = allLeaves.indexOf(anchor);
            const i2 = allLeaves.indexOf(v);
            if (i1 !== -1 && i2 !== -1)
              return Array.from(
                new Set([
                  ...(i ? s : []),
                  ...allLeaves.slice(Math.min(i1, i2), Math.max(i1, i2) + 1),
                ]),
              );
          }
        }
        if (i) {
          setLastSel(v);
          if (s.includes(v)) return s.filter((p) => p !== v);
          return [...s, v];
        }
        setLastSel(v);
        return [v];
      });
    },
    [tree, lastSel, cPathname, findActiveLeaf],
  );
  const clearSelection = useCallback(() => {
    setSelLeaves([]);
    setLastSel(null);
  }, []);
  const mergeLeaves = useCallback(
    (v: string[]) => {
      const leafOrder = new Map<string, number>();
      (
        /**
         * Records each leaf's traversal index so merged pages retain sidebar order.
         *
         * @param nodes Navigation subtree to index.
         * @param order Next traversal index to assign.
         *
         * @return The next index after this subtree has been visited.
         */
        function walk(nodes: Tree[], order = 0): number {
          for (const node of nodes) {
            if (node.type === 'leaf' && node.path) leafOrder.set(node.path, order++);
            if (node.type === 'branch' && node.children) order = walk(node.children, order);
          }
          return order;
        }
      )(tree);
      const orderedPaths = Array.from(new Set(v)).sort(
        (a, b) =>
          (leafOrder.get(a) ?? Number.MAX_SAFE_INTEGER) -
          (leafOrder.get(b) ?? Number.MAX_SAFE_INTEGER),
      );
      if (orderedPaths.length < 2) return;
      setInputDlg({
        open: true,
        title: 'Merge Leaves',
        label: 'New leaf title',
        value: 'Merged Leaf',
        onCancel: () => {},
        onSave: (nTitle) => {
          void runMutation(
            async () => {
              try {
                const [firstPath, ...restPaths] = orderedPaths;
                if (!firstPath) throw new Error('Not enough valid documents to merge');
                setTree((v) => {
                  /**
                   * Removes merged pages and empty branches from the optimistic sidebar tree.
                   *
                   * @param items - Navigation nodes to retain or prune recursively.
                   *
                   * @returns The tree with merged leaf paths removed.
                   */
                  const prune = (items: Tree[]): Tree[] => {
                    const n: Tree[] = [];
                    for (const node of items) {
                      if (node.type === 'leaf') {
                        if (!node.path || new Set(restPaths).has(node.path)) continue;
                        n.push(node.path === firstPath ? { ...node, title: nTitle } : node);
                        continue;
                      }
                      if (!node.children) {
                        n.push(node);
                        continue;
                      }
                      const children = prune(node.children);
                      if (children.length > 0) n.push({ ...node, children });
                    }
                    return n;
                  };
                  return prune(v);
                });
                const pages = (
                  await Promise.all(orderedPaths.map((p) => actions.read.doc.get({ path: p })))
                )
                  .map((r, i) => ({ path: orderedPaths[i]!, doc: r?.data as Md | undefined }))
                  .filter((e): e is { path: string; doc: Md } => Boolean(e.doc));
                if (pages.length < 2) throw new Error('Not enough valid documents to merge');
                const hoisted = new Set<string>();
                const mergedContent =
                  (hoisted.size > 0 ? Array.from(hoisted).join('\n') + '\n\n' : '') +
                  pages
                    .map(({ doc: d }) => {
                      let raw =
                        (typeof d.source === 'string' ? d.source : '') ||
                        sidebarLatestContent(d.content) ||
                        '';
                      // Extract standard imports securely without collapsing body blocks.
                      raw = raw.replace(/^import\s+[^;]+;/gm, (m) => {
                        hoisted.add(m.trim());
                        return '';
                      });
                      // Extract generated MDX exports targeting typical runtime const outputs.
                      raw = raw.replace(
                        /^export\s+(const|let|var|type|interface)\s+[^;]+;/gm,
                        (m) => {
                          hoisted.add(m.trim());
                          return '';
                        },
                      );
                      return `## ${d.title || 'Untitled'}\n\n${raw.trim()}`;
                    })
                    .join('\n\n');
                const mergedDesc = pages
                  .map(({ doc: d }) => d.description)
                  .filter(Boolean)
                  .join(' ')
                  .substring(0, 500);
                const { data: nDoc, error: createErr } = (await actions.write.doc.editor({
                  path: firstPath,
                  title: nTitle,
                  description: mergedDesc,
                  source: mergedContent,
                })) as ActionRes<Md>;
                if (createErr || !nDoc) throw createErr || new Error('Failed to merge doc');
                const { error: srcErr } = await actions.write.doc.retargetSources({
                  sourceIds: restPaths,
                  targetId: nDoc.path || firstPath,
                });
                if (srcErr) throw srcErr;
                // Pass the raw selection path to the RM action so Sanity identifiers are not rewritten with `.mdx` by verifyWrite.
                for (const p of restPaths) {
                  if (HygieneRegex.REGEX_INDEX_MD_MDX_I_REGEX().test(p))
                    await actions.write.doc.rm({ path: dirname(p), type: 'folder' });
                  else await actions.write.doc.rm({ path: p, assets: false, type: 'doc' });
                }
                setSelLeaves([]);
                setLastSel(null);
                const tgtRoute = nDoc.pathname || docsPath(dirname(firstPath).toLowerCase());
                memoryDrafts.set(tgtRoute, {
                  source:
                    (typeof nDoc.source === 'string' ? nDoc.source : '') ||
                    sidebarLatestContent(nDoc.content) ||
                    '',
                  draft: {
                    content: Array.isArray(nDoc.content) ? nDoc.content : [],
                    description: nDoc.description || '',
                    path: nDoc.path || firstPath,
                    title: nDoc.title || nTitle,
                  },
                  metadata: nDoc,
                });
                $unsavedDrafts.setKey(tgtRoute, false);
                const tgtUrl = new URL(tgtRoute, window.location.origin);
                tgtUrl.searchParams.set('mode', 'edit');
                window.history.pushState(null, '', tgtUrl.toString());
                document.dispatchEvent(
                  new CustomEvent('docs:navigate', {
                    detail: {
                      url: tgtRoute,
                      pathname: tgtRoute,
                      path: nDoc.path || firstPath,
                      title: nDoc.title || nTitle,
                      description: mergedDesc,
                      source: mergedContent,
                      content: Array.isArray(nDoc.content) ? nDoc.content : undefined,
                      compiledMDX: '',
                    },
                  }),
                );
                toast.success('Leaves merged successfully.');
              } catch (err) {
                setTree(JSON.parse(JSON.stringify(tree)) as Tree[]);
                throw err;
              }
            },
            'Failed to merge leaves.',
            () => {
              setLoading(true);
            },
            () => {
              setLoading(false);
            },
          );
        },
      });
    },
    [tree],
  );
  const addSection = useCallback(
    (o?: { title?: string; description?: string }) => {
      if ($transition.get()) return;
      setInputDlg({
        open: true,
        title: o?.title || 'Add Tree',
        description: o?.description,
        label: 'Tree name',
        value: 'Untitled Tree',
        onCancel: () => {},
        onSave: (name) => {
          setInputDlg(null);
          setCreating(true);
          (async () => {
            try {
              const { data: sNameRes } = await actions.read.util.node({ op: 'name', val: name });
              const tSectId = `temp_s_${Date.now()}`;
              const tGrpId = `temp_g_${Date.now()}`;
              const tLeafId = `temp_l_${Date.now()}`;
              const dPath = `${(sNameRes as string) || 'untitled'}/general/untitled`;
              const url = buildRoute(tSectId, tGrpId, tLeafId);
              const sectUrl = docsPath(tSectId);
              setTree((c) => {
                const nTree = JSON.parse(JSON.stringify(c)) as Tree[];
                if (!nTree.find((n) => n.type === 'branch' && 'url' in n && n.url === sectUrl))
                  nTree.push({
                    type: 'branch',
                    origName: tSectId,
                    permission: 'write',
                    title: name,
                    url: sectUrl,
                    children: [
                      {
                        type: 'branch',
                        origName: tGrpId,
                        permission: 'write',
                        title: 'General',
                        url: buildRoute(tSectId, tGrpId),
                        children: [
                          {
                            type: 'leaf',
                            fileType: 'mdx',
                            origName: tLeafId,
                            path: dPath,
                            permission: 'write',
                            title: 'Untitled',
                            description: '',
                            url,
                            source: '',
                          },
                        ],
                      },
                    ],
                    firstLeafUrl: url,
                    hue: getHue(name),
                  });
                return nTree;
              });
              memoryDrafts.set(url, {
                source: '',
                draft: { content: [], description: '', path: dPath, title: 'Untitled' },
                metadata: { path: dPath, title: 'Untitled', description: '', pathname: url },
              });
              $unsavedDrafts.setKey(url, false);
              const tgtUrl = new URL(url, window.location.origin);
              tgtUrl.searchParams.set('mode', 'edit');
              window.history.pushState(null, '', tgtUrl.toString());
              document.dispatchEvent(
                new CustomEvent('docs:navigate', {
                  detail: {
                    url: url,
                    pathname: url,
                    path: dPath,
                    title: 'Untitled',
                    description: '',
                    source: '',
                    content: [],
                    compiledMDX: '',
                  },
                }),
              );
              const { data, error } = await actions.write.doc.createSection({ title: name });
              if (error || !data) throw new Error(errorMessage(error, 'Failed to create tree.'));
              setTimeout(() => {
                void refreshTree();
              }, 2500);
            } catch (err) {
              console.error('[addSection] Creation failed:', err);
              toast.error(err instanceof Error ? err.message : 'Failed to create tree.');
              void refreshTree();
            } finally {
              setCreating(false);
            }
          })();
        },
      });
    },
    [refreshTree],
  );
  const uploadAsLeaf = useCallback(
    async (f: FileList | File[] | null, t: string) => {
      if ($transition.get() || !f || f.length === 0) return;
      runMutation(
        async () => {
          const dir = dirname(t);
          for (let i = 0; i < f.length; i++) {
            const file = f[i];
            if (!file || !HygieneRegex.REGEX_MD_MDX_I_REGEX().test(file.name)) {
              toast.error(`File ${file?.name} must be a Markdown document to be a leaf.`);
              continue;
            }
            const baseName =
              sanitizeName(file.name.replace(HygieneRegex.REGEX_I_REGEX(), '')) || 'untitled';
            const { error: wErr } = await actions.write.doc.editor({
              path: `${dir && dir !== '.' ? `${dir}/` : ''}${baseName}`,
              title: baseName.replace(HygieneRegex.REGEX_G_REGEX_2(), ' '),
              source: await file.text(),
            });
            if (wErr) throw wErr;
          }
          await refreshTree();
          toast.success('Leaves uploaded successfully.');
        },
        'Failed to upload as leaf.',
        () => {
          setLoading(true);
        },
        () => {
          setLoading(false);
        },
      );
    },
    [refreshTree],
  );
  const triggerRenameSection = useCallback(
    (t: Tree) => {
      const cName = t.type === 'branch' ? t.origName : '';
      const currTitle = cTitle(toNodeLabel(t.title || cName)) || cName;
      setInputDlg({
        open: true,
        title: 'Rename Tree',
        label: 'Tree name',
        value: currTitle,
        onCancel: () => {},
        onSave: (nTitle) => {
          if ($transition.get() || t.type !== 'branch') return;
          if (!nTitle || nTitle === currTitle) return;
          runMutation(
            async () => {
              const { error: err } = await actions.write.doc.retitle({
                id: t.origName,
                title: nTitle,
              });
              if (err) throw err;
              await refreshTree();
            },
            'Failed to process rename.',
            () => {
              setLoading(true);
            },
            () => {
              setLoading(false);
            },
          );
        },
      });
    },
    [refreshTree],
  );
  const SidebarActions: {
    saveHue: () => void;
    makeAsset?: () => Promise<void>;
    renderSects?: (t: Tree) => TreeMenuAction[];
  } = {
    saveHue: useCallback(() => {
      if ($transition.get() || !hueDlg?.section || hueDlg.section.type !== 'branch') return;
      runMutation(
        async () => {
          const tgtSectId = hueDlg.section.origName;
          // Apply hue mutation to Sanity
          const { error: err } = await actions.write.doc.hue({ id: tgtSectId, hue: hueDlg.hue });
          if (err) throw err;
          // 1. Optimistically update our local tree state so the sidebar dot updates immediately
          setTree((p) => {
            const n = [...p];
            const idx = n.findIndex((s) => s.origName === tgtSectId);
            const section = n[idx];
            if (idx !== -1 && section?.type === 'branch') n[idx] = { ...section, hue: hueDlg.hue };
            return n;
          });
          setHueDlg(null);
          // 2. Wait 2.5 seconds to allow the CDN to index the hue change so it persists properly across page loads.
          await new Promise((r) => setTimeout(r, 2500));
          // 3. Refresh tree so subsequent queries use the correct backend hue.
          await refreshTree();
          // 4. Hot-swap the CSS variables robustly
          try {
            const html = await (await fetch(window.location.href)).text();
            const styleMatch = html.match(/<style[^>]*>([\s\S]*?--primary-1:[\s\S]*?)<\/style>/i);
            if (styleMatch) {
              let styleEl = document.getElementById('terra-dynamic-hue');
              if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = 'terra-dynamic-hue';
                document.head.appendChild(styleEl);
              }
              styleEl.innerHTML = styleMatch[1] || '';
              document.dispatchEvent(new CustomEvent('docs:hue-change'));
            } else {
              const inlineMatch = html.match(/<[^>]+style=["']([^"']*?--primary-1:[^"']*?)["']/i);
              if (inlineMatch) document.documentElement.style.cssText = inlineMatch[1] || '';
              else window.location.reload();
            }
          } catch {
            window.location.reload();
          }
        },
        'Failed to update color.',
        () => {
          setLoading(true);
        },
        () => {
          setLoading(false);
        },
      );
    }, [hueDlg, refreshTree]),
  };
  const rmBranch = useCallback(
    async (f: string, _bPath: string, s: string): Promise<void> => {
      const pNorm = dirname(f) === '.' ? '' : dirname(f);
      let prevTree: Tree[] = [];
      setTree((c) => {
        prevTree = c;
        const nTree = JSON.parse(JSON.stringify(c)) as Tree[];
        const sibs = getSiblings(nTree, pNorm);
        const idx = sibs.findIndex(
          (n) => n.type === 'branch' && [pNorm, n.origName].filter(Boolean).join('/') === f,
        );
        if (idx !== -1) sibs.splice(idx, 1);
        return nTree;
      });
      const currPath = cPathname.toLowerCase().replace(HygieneRegex.REGEX_PATTERN_REGEX_3(), '');
      const currPrefix = docsPath(s)
        .toLowerCase()
        .replace(HygieneRegex.REGEX_PATTERN_REGEX_3(), '');
      const nPrefix = docsPath(dirname(s));
      const redirect =
        currPath !== currPrefix && !currPath.startsWith(`${currPrefix}/`)
          ? null
          : `${nPrefix.replace(HygieneRegex.REGEX_PATTERN_REGEX_3(), '')}${currPath.slice(currPrefix.length)}` ||
            nPrefix;
      try {
        const { error: err } = await actions.write.doc.rm({ path: s, type: 'folder' });
        if (err && !errorMessage(err, '').includes('folder not found')) throw err;
        await refreshTree();
        if (redirect && redirect !== cPathname) navDocs({ href: redirect, mode: 'view' });
      } catch (err) {
        setTree(prevTree);
        throw err;
      }
    },
    [cPathname, refreshTree],
  );
  const rmLeaf = useCallback(
    async (p: string, b: string, a: boolean): Promise<void> => {
      const isIdx = HygieneRegex.REGEX_INDEX_MD_MDX_I_REGEX().test(p);
      const tgtPath = isIdx ? dirname(p) : p;
      const tgtType = isIdx ? 'folder' : 'doc';
      let prevTree: Tree[] = [];
      setTree((c) => {
        prevTree = c;
        const nTree = JSON.parse(JSON.stringify(c)) as Tree[];
        const sibs = getSiblings(nTree, b);
        const i = sibs.findIndex((n) => (n.type === 'leaf' ? n.path === p : false));
        if (i !== -1) sibs.splice(i, 1);
        return nTree;
      });
      try {
        const { error: err } = await actions.write.doc.rm(
          isIdx ? { path: tgtPath, type: tgtType } : { assets: a, path: tgtPath, type: tgtType },
        );
        if (err && !errorMessage(err, '').includes('folder not found')) throw err;
        await refreshTree();
        if (a) navDocs({ href: docsPath(dirname(p).replace(/^\.\/?/, '')), mode: 'view' });
      } catch (err) {
        setTree(prevTree);
        throw err;
      }
    },
    [refreshTree],
  );
  const openCreate = useCallback(
    (p: string, v: string): void => {
      if ($transition.get()) return;
      setInputDlg({
        open: true,
        title: 'Add Leaf',
        label: 'Leaf title',
        value: 'Untitled Leaf',
        onCancel: () => {},
        onSave: (name) => {
          setInputDlg(null);
          setCreating(true);
          (async () => {
            try {
              const { data: res, error: resErr } = await actions.read.doc.resolvePath({
                path: p,
                title: name,
              });
              if (resErr || !res) throw resErr || new Error('Failed to resolve path');
              const dPath = res.path;
              const tLeafId = `temp_l_${Date.now()}`;
              const sectId = urlIds.sectionId;
              let url = '';
              // SAFETY: Preserve the parent ID mapping fallback.
              let aParentId = v;
              if (
                typeof window !== 'undefined' &&
                (!aParentId || aParentId === '.' || aParentId === sectId)
              ) {
                try {
                  const curr = parseDocsRoute(window.location.pathname + window.location.search);
                  if (curr.groupId) aParentId = curr.groupId;
                  else if (curr.sectionId) aParentId = curr.sectionId;
                } catch {
                  // The existing parent remains the safe fallback.
                }
              }
              url =
                aParentId === sectId
                  ? buildRoute(sectId, undefined, tLeafId)
                  : buildRoute(sectId, aParentId, tLeafId);
              setTree((v) => {
                const nTree = JSON.parse(JSON.stringify(v)) as Tree[];
                /**
                 * Inserts a new temporary page under its target branch if it is not already present.
                 *
                 * @param nodes - Navigation nodes searched for the target branch.
                 * @param tgtId - Branch identifier that should receive the new page.
                 *
                 * @returns Whether the target branch was found and updated.
                 */
                const insertLeaf = (nodes: Tree[], tgtId: string): boolean => {
                  for (const n of nodes) {
                    if (n.type === 'branch') {
                      if (n.origName === tgtId) {
                        if (!n.children) n.children = [];
                        // Prevent duplicate pushes when this component re-renders.
                        if (!n.children.find((c) => c.type === 'leaf' && c.url === url))
                          n.children.push({
                            type: 'leaf',
                            fileType: 'mdx',
                            origName: tLeafId,
                            path: dPath,
                            permission: 'write',
                            title: name,
                            description: '',
                            url,
                            source: '',
                          });
                        return true;
                      }
                      if (n.children && insertLeaf(n.children, tgtId)) return true;
                    }
                  }
                  return false;
                };
                insertLeaf(nTree, aParentId);
                return nTree;
              });
              memoryDrafts.set(url, {
                source: '',
                draft: { content: [], description: '', path: dPath, title: name },
                metadata: { path: dPath, title: name, description: '', pathname: url },
              });
              $unsavedDrafts.setKey(url, false);
              const tgtUrl = new URL(url, window.location.origin);
              tgtUrl.searchParams.set('mode', 'edit');
              window.history.pushState(null, '', tgtUrl.toString());
              document.dispatchEvent(
                new CustomEvent('docs:navigate', {
                  detail: {
                    url: url,
                    pathname: url,
                    path: dPath,
                    title: name,
                    description: '',
                    source: '',
                    content: [],
                    compiledMDX: '',
                  },
                }),
              );
              const { data, error: err } = (await actions.write.doc.editor({
                source: '',
                description: '',
                path: dPath,
                title: name,
                parentId: aParentId,
              })) as ActionRes<Md>;
              if (err || !data) throw err || new Error('Failed to create Docs leaf.');
              setTimeout(() => {
                void refreshTree();
              }, 2500);
            } catch (err) {
              console.error('[openCreate] Creation failed:', err);
              toast.error('Failed to create Docs leaf.');
              void refreshTree();
            } finally {
              setCreating(false);
            }
          })();
        },
      });
    },
    [refreshTree, urlIds.sectionId],
  );
  const addGroup = useCallback(
    (p: string, s: string) => {
      if ($transition.get()) return;
      setInputDlg({
        open: true,
        title: 'Add Branch',
        label: 'Branch name',
        value: 'Untitled Branch',
        onCancel: () => {},
        onSave: (name) => {
          setInputDlg(null);
          setCreating(true);
          (async () => {
            try {
              const { data: res, error: resErr } = await actions.read.doc.resolvePath({
                path: p,
                title: name,
              });
              if (resErr || !res) throw resErr || new Error('Failed to resolve path');
              const dPath = `${res.dir}/untitled`;
              const tGrpId = `temp_g_${Date.now()}`;
              const tLeafId = `temp_l_${Date.now()}`;
              const rootId = s || urlIds.sectionId;
              const url = buildRoute(rootId, tGrpId, tLeafId);
              const gUrl = buildRoute(rootId, tGrpId);
              setTree((v) => {
                const nTree = JSON.parse(JSON.stringify(v)) as Tree[];
                /**
                 * Adds a temporary group and its index page beneath the target branch.
                 *
                 * @param nodes - Navigation nodes searched for the target branch.
                 * @param tgtId - Branch identifier that should receive the group.
                 *
                 * @returns Whether the target branch was found and updated.
                 */
                const insertGroup = (nodes: Tree[], tgtId: string): boolean => {
                  for (const n of nodes) {
                    if (n.type === 'branch') {
                      if (n.origName === tgtId) {
                        if (!n.children) n.children = [];
                        if (
                          !n.children.find(
                            (c) => c.type === 'branch' && 'url' in c && c.url === gUrl,
                          )
                        )
                          n.children.push({
                            type: 'branch',
                            origName: tGrpId,
                            permission: 'write',
                            title: name,
                            url: gUrl,
                            children: [
                              {
                                type: 'leaf',
                                fileType: 'mdx',
                                origName: tLeafId,
                                path: dPath,
                                permission: 'write',
                                title: 'Untitled',
                                description: '',
                                url,
                                source: '',
                              },
                            ],
                          });
                        return true;
                      }
                      if (n.children && insertGroup(n.children, tgtId)) return true;
                    }
                  }
                  return false;
                };
                insertGroup(nTree, rootId);
                return nTree;
              });
              memoryDrafts.set(url, {
                source: '',
                draft: { content: [], description: '', path: dPath, title: 'Untitled' },
                metadata: { path: dPath, title: 'Untitled', description: '', pathname: url },
              });
              $unsavedDrafts.setKey(url, false);
              const tgtUrl = new URL(url, window.location.origin);
              tgtUrl.searchParams.set('mode', 'edit');
              window.history.pushState(null, '', tgtUrl.toString());
              document.dispatchEvent(
                new CustomEvent('docs:navigate', {
                  detail: {
                    url: url,
                    pathname: url,
                    path: dPath,
                    title: 'Untitled',
                    description: '',
                    source: '',
                    content: [],
                    compiledMDX: '',
                  },
                }),
              );
              const { data: gData, error: gErr } = await actions.write.doc.createGroup({
                title: name,
                path: gUrl,
                sectionId: rootId,
              });
              if (gErr || !gData) throw gErr || new Error('Failed to create branch.');
              const { data, error: err } = (await actions.write.doc.editor({
                source: '',
                description: '',
                path: dPath,
                title: 'Untitled',
                parentId:
                  typeof gData === 'object' && '_id' in gData && typeof gData._id === 'string'
                    ? gData._id
                    : undefined,
              })) as ActionRes<Md>;
              if (err || !data) throw err || new Error('Failed to create branch leaf.');
              setTimeout(() => {
                void refreshTree();
              }, 2500);
            } catch (err) {
              console.error('[addGroup] Creation failed:', err);
              toast.error('Failed to create branch.');
              void refreshTree();
            } finally {
              setCreating(false);
            }
          })();
        },
      });
    },
    [refreshTree, urlIds.sectionId],
  );
  const mvLeaf = useCallback(
    async ({
      path: p,
      tTarget: t,
      tpath: v,
      tPosition: r,
    }: {
      path: string;
      tTarget?: string;
      tpath: string;
      tPosition?: 'after' | 'before';
    }): Promise<void> => {
      console.warn('[docs:mv-leaf]', {
        path: p,
        tTarget: t,
        tpath: v,
        tPosition: r,
      });
      const prevTree = JSON.parse(JSON.stringify(tree)) as Tree[];
      let _nPath = p;
      try {
        const pPath =
          (
            /**
             * Finds the containing branch path for a leaf before moving it.
             *
             * @param nodes Navigation subtree to search.
             * @param tgtPath Storage path of the leaf being moved.
             * @param currPath Branch path accumulated during traversal.
             *
             * @return Parent branch path, or `null` when the leaf is absent.
             */
            function findParentPath(nodes: Tree[], tgtPath: string, currPath = ''): string | null {
              for (const n of nodes) {
                if (n.type === 'leaf' && n.path === tgtPath) return currPath || '.';
                if (n.type === 'branch' && n.children) {
                  const found = findParentPath(
                    n.children,
                    tgtPath,
                    currPath ? `${currPath}/${n.origName}` : n.origName,
                  );
                  if (found) return found;
                }
              }
              return null;
            }
          )(tree, p) || '';
        const isMovingBranch = pPath !== v;
        const nTree = JSON.parse(JSON.stringify(tree)) as Tree[];
        const oldSibs = getSiblings(nTree, pPath);
        const sIdx = oldSibs.findIndex((n) => (n.type === 'leaf' ? n.path === p : false));
        let movedNode = null;
        if (sIdx !== -1) movedNode = oldSibs.splice(sIdx, 1)[0];
        const tgtSibs = getSiblings(nTree, v);
        let iIdx = tgtSibs.length;
        if (t) {
          const tgtIdx = tgtSibs.findIndex((n) =>
            n.type === 'leaf'
              ? n.path === t
              : n.type === 'branch' && [v, n.origName].filter(Boolean).join('/') === t,
          );
          if (tgtIdx !== -1) iIdx = (r ?? 'before') === 'before' ? tgtIdx : tgtIdx + 1;
        }
        if (movedNode) tgtSibs.splice(iIdx, 0, movedNode);
        setTree(nTree);
        if (isMovingBranch) {
          const tgtNorm = v === '.' ? '' : v;
          const folderBacked = HygieneRegex.REGEX_INDEX_MD_MDX_I_REGEX().test(p);
          const leafDirName = folderBacked
            ? p.split('/').slice(-2)[0]
            : bName(p, p.match(HygieneRegex.REGEX_I_REGEX())?.[0]);
          const ext = p.match(HygieneRegex.REGEX_I_REGEX())?.[0] ?? '.mdx';
          const nPath = folderBacked
            ? `${tgtNorm === '.' ? '' : `${tgtNorm}/`}${leafDirName}/index${ext}`
            : `${tgtNorm === '.' ? '' : `${tgtNorm}/`}${leafDirName}${ext}`;
          if (p !== nPath) {
            const { data: docData } = await actions.read.doc.get({ path: p });
            const { data: movedDoc, error } = await actions.write.doc.commit({
              cur: p,
              next: nPath,
              source:
                docData &&
                typeof docData === 'object' &&
                'source' in docData &&
                typeof docData.source === 'string'
                  ? docData.source
                  : '',
            });
            _nPath = (movedDoc as Md | undefined)?.path || nPath;
            if (error) {
              setTree(prevTree);
              toast.error(errorMessage(error, 'Move failed'));
              notify({
                error: new Error(errorMessage(error, 'Move failed')),
                fallback: 'Failed to move Docs leaf.',
              });
              return;
            }
          }
        }
        if (tgtSibs.length > 0) {
          const parentIds = v.split('/');
          const parentId = parentIds[parentIds.length - 1];
          if (parentId && parentId !== '.') {
            const { error } = await actions.write.doc.reorder({
              id: parentId,
              /* Identify whether we are patching a branch or tree natively */
              field: parentIds.length > 1 ? 'leaves' : 'groups',
              items: tgtSibs
                .filter((s) => s.type === 'leaf')
                .map((s) => ({ _type: 'reference', _ref: s === movedNode ? _nPath : s.origName })),
            });
            if (error) throw error;
          }
        }
        if (isMovingBranch && oldSibs) {
          const oldParentIds = pPath.split('/');
          const oldParentId = oldParentIds[oldParentIds.length - 1];
          if (oldParentId && oldParentId !== '.') {
            const { error } = await actions.write.doc.reorder({
              id: oldParentId,
              field: oldParentIds.length > 1 ? 'leaves' : 'groups',
              items: oldSibs
                .filter((s) => s.type === 'leaf')
                .map((s) => ({ _type: 'reference', _ref: s.origName })),
            });
            if (error) throw error;
          }
        }
        await refreshTree();
      } catch (err: unknown) {
        setTree(prevTree);
        toast.error(err instanceof Error ? err.message : 'Move failed');
        notify({
          error: err instanceof Error ? err : new Error('Move failed'),
          fallback: 'Failed to move Docs leaf.',
        });
        void refreshTree();
      }
    },
    [tree, refreshTree],
  );
  const mvBranch = useCallback(
    async ({
      fPath: f,
      pPath: p,
      tpath: t,
      tPosition: v,
      tTarget: r,
    }: {
      fPath: string;
      pPath: string;
      tpath: string;
      tPosition?: 'after' | 'before';
      tTarget?: string;
    }): Promise<void> => {
      if (p !== t) return;
      try {
        const nTree = JSON.parse(JSON.stringify(tree)) as Tree[];
        const oldSibs = getSiblings(nTree, p);
        const srcIdx = oldSibs.findIndex((n) =>
          n.type === 'branch' ? [p, n.origName].filter(Boolean).join('/') === f : false,
        );
        let movedNode = null;
        if (srcIdx !== -1) movedNode = oldSibs.splice(srcIdx, 1)[0];
        const tgtSibs = getSiblings(nTree, t);
        let iIdx = tgtSibs.length;
        const tIdx = tgtSibs.findIndex(
          (n) => n.type === 'branch' && [t, n.origName].filter(Boolean).join('/') === r,
        );
        if (tIdx !== -1) iIdx = (v ?? 'before') === 'before' ? tIdx : tIdx + 1;
        if (movedNode) tgtSibs.splice(iIdx, 0, movedNode);
        setTree(nTree);
        if (tgtSibs.length > 0) {
          const parentIds = t.split('/');
          const parentId = parentIds[parentIds.length - 1];
          if (parentId && parentId !== '.') {
            const { error } = await actions.write.doc.reorder({
              id: parentId,
              field: 'groups',
              items: tgtSibs
                .filter((s) => s.type === 'branch')
                .map((s) => ({ _type: 'reference', _ref: s.origName })),
            });
            if (error) throw error;
          }
        }
        await refreshTree();
      } catch (err: unknown) {
        setTree(JSON.parse(JSON.stringify(tree)) as Tree[]);
        toast.error(err instanceof Error ? err.message : 'Move failed');
        notify({
          error: err instanceof Error ? err : new Error('Move failed'),
          fallback: 'Failed to reorder Docs branches.',
        });
        void refreshTree();
      }
    },
    [tree, refreshTree],
  );
  const actionDisabled = creating || loading;
  const assetChoices = useMemo(
    () =>
      components
        .filter((c) => c.name !== 'Leaf' && c.name !== 'Visualize')
        .map((c) => ({
          label: c.name.replace(/([a-z])([A-Z])/g, '$1 $2'),
          name: c.name,
        })),
    [],
  );
  useEffect(() => {
    if (!assetTgt) return;
    if (!assetChoices.some((c) => c.name === assetComp)) setAssetComp(assetChoices[0]?.name ?? '');
    setAssetDialogOpen(true);
  }, [assetTgt, assetChoices, assetComp]);
  SidebarActions.makeAsset = useCallback(async (): Promise<void> => {
    if (!assetTgt || !assetComp || assetBusy) return;
    try {
      setAssetBusy(true);
      const { error } = await actions.write.doc.asset({
        path: assetTgt.path,
        component: assetComp,
        title: assetTgt.title,
        description: '',
      });
      if (error) throw error;
      setAssetDialogOpen(false);
      setAssetTgt(null);
      toast.success('Asset created successfully.');
      await refreshTree();
    } catch (err) {
      console.error('[Sidebar] Failed to convert page to asset:', err);
      notify({
        error: err instanceof Error ? err : new Error('Failed to convert page to asset.'),
        fallback: 'Failed to convert page to asset.',
      });
    } finally {
      setAssetBusy(false);
    }
  }, [assetBusy, assetComp, assetTgt, refreshTree]);
  SidebarActions.renderSects = useCallback(
    (t: Tree) => {
      const origName = t.type === 'branch' ? t.origName : '';
      const slugPath =
        'url' in t && t.url ? t.url.replace(HygieneRegex.REGEX_DOCS_REGEX(), '') : '';
      const titleStr = cTitle(toNodeLabel(t.title || origName));
      return [
        {
          icon: <AttchsLinkIcon />,
          label: 'Copy link',
          disabled: actionDisabled,
          onSelect: () => {
            void navigator.clipboard.writeText(
              `${window.location.origin}${'url' in t && t.url ? t.url : ''}`,
            );
            toast.success('Link copied');
          },
        },
        {
          icon: <Box />,
          label: 'Manage attachments',
          disabled: actionDisabled,
          onSelect: () => {
            setManageAttTgt({
              path: slugPath,
              title: titleStr || slugPath,
              scope: 'section',
              node: t,
            });
          },
        },
        {
          icon: <Download />,
          label: 'Download tree',
          disabled: actionDisabled,
          onSelect: ((paths, nodeIds) => () => {
            setExportTgt({
              paths,
              rootDir: slugPath,
              filename: sanitizeName(titleStr || slugPath),
              title: `${titleStr} docs`,
              nodeIds,
            });
          })(
            Array.from(new Set([...toPaths(t.type === 'branch' ? t.children : [])])),
            extractAllNodeIds([t]),
          ),
        },
        {
          icon: <ArrowUpRight />,
          label: 'Make asset',
          disabled: actionDisabled,
          onSelect: () => {
            setAssetTgt({ path: slugPath, title: titleStr || slugPath });
          },
        },
        ...(permission === 'write'
          ? [
              {
                disabled: actionDisabled,
                icon: <Edit />,
                label: 'Rename tree',
                onSelect: () => {
                  triggerRenameSection(t);
                },
              },
              {
                disabled: actionDisabled,
                icon: <ColorPalette />,
                label: 'Change color',
                onSelect: () => {
                  setHueDlg({
                    open: true,
                    hue: getHue(t.title || slugPath, t.type === 'branch' ? t.hue : undefined),
                    section: t,
                  });
                },
              },
              {
                variant: 'destructive' as const,
                disabled: actionDisabled,
                icon: <TrashCan />,
                label: 'Delete tree',
                onSelect: () => {
                  setDelTgt({
                    kind: 'section',
                    path: origName,
                    slugPath,
                    title: titleStr || slugPath,
                    origNode: t,
                  });
                },
              },
            ]
          : []),
      ];
    },
    [permission, actionDisabled, triggerRenameSection],
  );
  const getTree = useCallback(() => tree, [tree]);
  const userLabel = userData?.name ?? userData?.email ?? 'Signed out';

  // CONTEXT
  const treeCtx = useMemo(
    () => ({
      creating,
      transitioning,
      drag,
      dState,
      mode: curMode,
      mvBranch,
      mvLeaf,
      pathname: cPathname,
      dimText: !sidebarTreeMatchesPage,
      refreshTree,
      shellPermission: permission,
      openCreate,
      addGroup,
      uploadAsLeaf,
      rmBranch,
      rmLeaf,
      setDrag: (d: DragState | null) => {
        setDrag(d);
        if (!d) setDState(null);
      },
      setDState,
      setHovered,
      hovered,
      setInputDlg,
      setTree,
      getTree,
      findActiveLeaf,
      setCPathname,
      selectedLeaves: selLeaves,
      handleSelect,
      clearSelection,
      mergeLeaves,
      setDelTarget: setDelTgt,
      setExportTarget: setExportTgt,
      setManageAttTgt,
      setAssetTarget: setAssetTgt,
    }),
    [
      creating,
      transitioning,
      drag,
      dState,
      curMode,
      mvBranch,
      mvLeaf,
      cPathname,
      sidebarTreeMatchesPage,
      refreshTree,
      permission,
      openCreate,
      addGroup,
      uploadAsLeaf,
      rmBranch,
      rmLeaf,
      hovered,
      selLeaves,
      handleSelect,
      clearSelection,
      mergeLeaves,
      getTree,
    ],
  );
  const disabled = loading || transitioning;
  const [atts, setAtts] = useState<Record<string, Sister[]>>({});
  const [attchDialogLoading, setAttchDialogLoading] = useState(false);
  const [a, setActive] = useState<{
    title: string;
    fullTitle: string;
    id: string;
    path: string;
    type: string;
  } | null>(null);
  const [addMode, setAddMode] = useState<AttchType | 'select' | 'page' | null>(null);
  const [url, setUrl] = useState('');
  const [query, setQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [selAtts, setSelAtts] = useState<
    {
      docPath: string;
      a: Sister;
    }[]
  >([]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const attchTripwireTrackedVars = {
    tgt: manageAttTgt,
    disabled,
    tree,
    atts,
    loading: attchDialogLoading,
    active: a,
    addMode,
    url,
    query,
    isCreating,
    selectedAtts: selAtts,
  };
  const attchTripwireNow = performance.now();
  const attchTripwireRenders = useRef(0);
  const attchTripwirePrevVars = useRef(attchTripwireTrackedVars);
  const attchTripwireWindowStart = useRef(attchTripwireNow);
  if (attchTripwireNow - attchTripwireWindowStart.current > 500) {
    attchTripwireWindowStart.current = attchTripwireNow;
    attchTripwireRenders.current = 0;
  }
  attchTripwireRenders.current++;
  if (attchTripwireRenders.current > 50) {
    const attchTripwireDiff: Record<
      string,
      {
        old: unknown;
        new: unknown;
      }
    > = {};
    for (const key of Object.keys(
      attchTripwireTrackedVars,
    ) as (keyof typeof attchTripwireTrackedVars)[])
      if (attchTripwireTrackedVars[key] !== attchTripwirePrevVars.current[key])
        attchTripwireDiff[key] = {
          old: attchTripwirePrevVars.current[key],
          new: attchTripwireTrackedVars[key],
        };
    console.error(`🚨 [TRIPWIRE TRIGGERED] Infinite Loop in ManageAttachmentsDialog 🚨`);
    console.error(
      `Detected 50 renders in rapid succession. Average delta: ${(attchTripwireNow - attchTripwireWindowStart.current).toFixed(2)}ms`,
    );
    console.error(
      'State Differences (What is causing the thrash):',
      JSON.stringify(attchTripwireDiff),
    );
    console.trace(`Trace for ManageAttachmentsDialog infinite loop`);
    throw new Error(
      `Render Tripwire killed infinite loop in ManageAttachmentsDialog. Check console for state diffs.`,
    );
  }
  attchTripwirePrevVars.current = attchTripwireTrackedVars;
  const nodeGroups = useMemo(() => {
    if (!manageAttTgt) return [];
    const n = manageAttTgt.node;
    if (manageAttTgt.scope === 'leaf') {
      const lTitle = cTitle(toNodeLabel(manageAttTgt.title)) || manageAttTgt.title;
      return [
        {
          groupTitle: 'Leaf',
          nodes: [
            {
              title: lTitle,
              fullTitle: lTitle,
              id: (n as Leaf).origName,
              path: (n as Leaf).path || '',
              type: 'Page' as const,
              node: n,
            },
          ],
        },
      ];
    }
    if (manageAttTgt.scope === 'group') {
      const gNodes = [];
      const gTitle = cTitle(toNodeLabel(manageAttTgt.title));
      gNodes.push({
        title: `${gTitle} (Index)`,
        fullTitle: gTitle,
        id: (n as Branch).origName,
        path: 'url' in n && n.url ? n.url.replace(HygieneRegex.REGEX_DOCS_REGEX(), '') : '',
        type: 'Index' as const,
        node: n,
      });
      (n as Branch).children?.forEach((c) => {
        if (c.type === 'leaf') {
          const lTitle = cTitle(toNodeLabel(c.title || c.origName));
          gNodes.push({
            title: lTitle,
            fullTitle: `${gTitle} / ${lTitle}`,
            id: c.origName,
            path: c.path || '',
            type: 'Page' as const,
            node: c,
          });
        }
      });
      return [{ groupTitle: gTitle, nodes: gNodes }];
    }
    if (manageAttTgt.scope === 'section') {
      const groups: {
        groupTitle: string;
        nodes: {
          title: string;
          fullTitle: string;
          id: string;
          path: string;
          type: 'Index' | 'Page';
          node: Tree;
        }[];
      }[] = [];
      const sectTitle = cTitle(toNodeLabel(manageAttTgt.title));
      groups.push({
        groupTitle: 'Tree Root',
        nodes: [
          {
            title: `${sectTitle} (Index)`,
            fullTitle: sectTitle,
            id: (n as Branch).origName,
            path: 'url' in n && n.url ? n.url.replace(HygieneRegex.REGEX_DOCS_REGEX(), '') : '',
            type: 'Index' as const,
            node: n,
          },
        ],
      });
      (n as Branch).children?.forEach((c) => {
        if (c.type === 'branch') {
          const gTitle = cTitle(toNodeLabel(c.title || c.origName));
          const gNodes = [];
          gNodes.push({
            title: `${gTitle} (Index)`,
            fullTitle: `${sectTitle} / ${gTitle}`,
            id: c.origName,
            path: 'url' in c && c.url ? c.url.replace(HygieneRegex.REGEX_DOCS_REGEX(), '') : '',
            type: 'Index' as const,
            node: c,
          });
          c.children?.forEach((l) => {
            if (l.type === 'leaf') {
              const lTitle = cTitle(toNodeLabel(l.title || l.origName));
              gNodes.push({
                title: lTitle,
                fullTitle: `${sectTitle} / ${gTitle} / ${lTitle}`,
                id: l.origName,
                path: l.path || '',
                type: 'Page' as const,
                node: l,
              });
            }
          });
          groups.push({ groupTitle: gTitle, nodes: gNodes });
        } else if (c.type === 'leaf') {
          const lTitle = cTitle(toNodeLabel(c.title || c.origName));
          groups[0]?.nodes.push({
            title: lTitle,
            fullTitle: `${sectTitle} / ${lTitle}`,
            id: c.origName,
            path: c.path || '',
            type: 'Page' as const,
            node: c,
          });
        }
      });
      return groups;
    }
    return [];
  }, [manageAttTgt]);
  const filteredLeaves = useMemo(() => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];
    const lowerQuery = trimmedQuery.toLowerCase();
    const leaves: {
      path: string;
      title: string;
      breadcrumb: string;
    }[] = [];
    (
      /**
       * Collects document leaves whose title or path matches the current sidebar search.
       *
       * @param nodes Tree nodes searched at the current hierarchy level.
       * @param pathStr Ancestor route prefix used when constructing each matching leaf path.
       *
       * @returns Nothing; appends matching leaf metadata to the enclosing search result list.
       */
      function walk(nodes: Tree[], pathStr: string): void {
        nodes.forEach((n) => {
          const currTitle = n.title || n.origName;
          if (n.type === 'leaf') {
            if (
              currTitle.toLowerCase().includes(lowerQuery) ||
              (n.path ? n.path.toLowerCase() : '').includes(lowerQuery)
            )
              leaves.push({ path: n.path!, title: currTitle, breadcrumb: pathStr });
          } else if (n.type === 'branch' && n.children)
            walk(n.children, pathStr ? `${pathStr} / ${currTitle}` : currTitle);
        });
      }
    )(tree, '');
    return leaves;
  }, [query, tree]);
  useEffect(() => {
    if (manageAttTgt?.scope === 'leaf') {
      const lTitle = cTitle(toNodeLabel(manageAttTgt.title)) || manageAttTgt.title;
      setActive({
        title: lTitle,
        fullTitle: lTitle,
        id: (manageAttTgt.node as Leaf).origName,
        path: (manageAttTgt.node as Leaf).path || '',
        type: 'Page',
      });
    } else setActive(null);
    setAddMode(null);
    setUrl('');
    setQuery('');
    setSelAtts([]);
  }, [manageAttTgt]);
  const fetchAtts = useCallback(async () => {
    if (!manageAttTgt) return;
    setAttchDialogLoading(true);
    setAtts(
      Object.fromEntries(
        await Promise.all(
          [
            ...new Set(
              (a
                ? [a.id]
                : nodeGroups.flatMap((group) => group.nodes.map((node) => node.id))
              ).filter((path): path is string => typeof path === 'string' && path.length > 0),
            ),
          ].map(async (path) => {
            const { data, error: err } = await actions.read.doc.attachments({
              path,
            });
            // hygiene-ignore single-use -- Normalize attachment metadata before applying the read-error fallback for this path.
            const attchs = Array.isArray(data)
              ? data.map((attch): Sister => {
                  const sister = attch as Sister;
                  return {
                    ...attch,
                    isMd:
                      typeof sister.isMd === 'boolean'
                        ? sister.isMd
                        : HygieneRegex.REGEX_MD_MDX_I_REGEX().test(attch.path),
                  };
                })
              : [];
            return [path, err ? [] : attchs] as const;
          }),
        ),
      ),
    );
    setAttchDialogLoading(false);
  }, [manageAttTgt, a, nodeGroups]);
  useEffect(() => {
    void fetchAtts();
  }, [fetchAtts]);

  // DRAG AND DROP
  // SELECTION
  /**
   * Toggles an attachment in the multi-selection, or replaces selection without a modifier key.
   *
   * @param e Mouse event whose modifier keys determine additive selection.
   * @param docPath Document path that owns the attachment.
   * @param a Attachment record to add or remove from the selection.
   *
   * @returns Nothing; updates the selected attachment set and stops its click from navigating.
   */
  const toggleSel = (e: React.MouseEvent, docPath: string, a: Sister) => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey)
      setSelAtts((v) => {
        if (v.find((p) => (p.a.id || p.a.path) === (a.id || a.path)))
          return v.filter((p) => (p.a.id || p.a.path) !== (a.id || a.path));
        return [...v, { docPath, a }];
      });
    else {
      setSelAtts([{ docPath, a }]);
    }
  };

  // ACTIONS
  const handleKeyboardDelete = useCallback(async () => {
    if (!selAtts.length) return;
    // 1. Snapshot for rollback
    const origSel = [...selAtts];
    // 2. Optimistic UI updates
    setAtts((v) => {
      const n = { ...v };
      for (const { docPath, a } of origSel) {
        n[docPath] = (n[docPath] || []).filter(
          (
            (key: string) => (p: Sister) =>
              (p.id || p.path) !== key
          )(a.id || a.path),
        );
      }
      return n;
    });
    setSelAtts([]);
    // 3. Background network operation
    try {
      for (const { docPath, a } of origSel) {
        if (a.isMd) await actions.write.doc.rm({ path: a.path, type: 'doc', assets: false });
        else if (a.id) {
          await actions.write.attachment.rm({ docPath, attachmentKey: a.id });
          if (a.path.startsWith('http')) await actions.write.asset.delete({ url: a.path });
        }
      }
      // Background sync just to ensure external alignment
      void fetchAtts();
    } catch {
      // 4. Failure rollback
      setAtts({ ...atts });
      setSelAtts(origSel);
      toast.error(`Failed to delete ${origSel.length === 1 ? 'attachment' : 'attachments'}`);
    }
  }, [atts, selAtts, fetchAtts]);

  // GLOBAL KEYBOARD SHORTCUTS
  useEffect(() => {
    if (!manageAttTgt) return;
    /**
     * Deletes the selected attachments when the user presses Backspace or Delete.
     *
     * @param e - Keyboard event received by the attachment manager.
     */
    const handleKeyDown = (e: KeyboardEvent) => {
      if (attchDialogLoading || disabled || selAtts.length === 0) return;
      const tgt = e.target as HTMLElement;
      if (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        void handleKeyboardDelete();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [manageAttTgt, attchDialogLoading, disabled, selAtts, handleKeyboardDelete]);
  /**
   * Adds remote URLs, package references, or an internal Docs page as attachments.
   *
   * @param v - One or more newline-separated URLs or route references.
   * @param type - Attachment category chosen by the user.
   * @param tgtPath - Document path receiving the new attachments.
   * @param titleOverride - Optional title for a newly created Docs leaf.
   */
  const addRemote = async (
    v: string,
    type: AttchType | 'page',
    tgtPath: string,
    titleOverride?: string,
  ) => {
    if (!tgtPath || !v.trim()) return;
    const urls = v
      .split(HygieneRegex.REGEX_N_S_REGEX())
      .filter((u) =>
        type === 'tsdocs'
          ? u.trim().length > 0
          : u.startsWith('http') || isDocsPath(u) || u.startsWith('/tsdocs') || type === 'page',
      );
    if (!urls.length) return;
    void runMutation(
      async () => {
        await Promise.allSettled(
          urls.map(async (u) => {
            let t = type;
            if (t === 'other')
              t = (u.toLowerCase().split('?')[0] ?? '').endsWith('.pdf')
                ? 'document'
                : HygieneRegex.REGEX_PNG_JPE_G_GIF_WEBP_SVG_AVIF_I_REGEX_2().test(
                      u.toLowerCase().split('?')[0] ?? '',
                    )
                  ? 'image'
                  : t;
            if (t === 'page') {
              // Directly inject a strict Sanity reference to the existing document.
              await actions.write.attachment.docRef({
                path: tgtPath,
                refId: u, // u is the pure Sanity path/id
                title:
                  titleOverride ||
                  u
                    .split('/')
                    .filter(Boolean)
                    .pop()
                    ?.replace(HygieneRegex.REGEX_G_REGEX_7(), ' ')
                    .replace(HygieneRegex.REGEX_B_W_G_REGEX(), (c) => c.toUpperCase()) ||
                  'Leaf',
              });
            } else if (t === 'youtube') {
              await actions.write.attachment.youtube({ path: tgtPath, url: u });
            } else if (t === 'website') {
              const { data: w } = await actions.read.external.website({
                url: u,
              });
              if (!w) throw new Error('Website import returned no content.');
              const dir = dirname(tgtPath);
              await actions.write.doc.editor({
                path: `${dir === '.' ? '' : `${dir}/`}${sanitizeName(w.title || 'website')}.mdx`,
                source: w.text,
                title: w.title,
                type: 'website',
                sourceUrl: u,
              });
            } else if (t === 'tsdocs') {
              await actions.write.attachment.link({
                path: tgtPath,
                url: u.startsWith('http')
                  ? u
                  : u.startsWith('/')
                    ? `${window.location.origin}${u}`
                    : `${window.location.origin}${docsPath(`tsdocs/${u}`)}`,
                type: 'tsdocs',
                title:
                  u
                    .split('/')
                    .filter(Boolean)
                    .pop()
                    ?.replace(HygieneRegex.REGEX_G_REGEX_7(), ' ')
                    .replace(HygieneRegex.REGEX_B_W_G_REGEX(), (c) => c.toUpperCase()) ||
                  'Reference',
              });
            } else
              await actions.write.attachment.remoteFile({
                path: tgtPath,
                url: u,
                type: t as AttchType,
              });
          }),
        );
        await fetchAtts();
        setAddMode(null);
        setUrl('');
      },
      'Failed to attach',
      () => {
        setAttchDialogLoading(true);
      },
      () => {
        setAttchDialogLoading(false);
      },
    );
  };
  /**
   * Creates a temporary leaf or refreshes an existing leaf after the host saves a page.
   *
   * @param path - Document path being created or edited.
   * @param isNew - Whether the path represents a new document.
   * @param customTitle - Optional title supplied by the editor.
   *
   * @returns Nothing; creates or updates the sidebar leaf for the saved document.
   */
  const attachPage = async (path: string, isNew = false, customTitle?: string) => {
    if (!a) return;
    let finalPath = path;
    let finalTitle = customTitle || path;
    if (isNew) {
      setIsCreating(true);
      try {
        const newId = `temp_l_${Date.now()}`;
        finalPath = newId;
        // Anchor document structurally inside the group to bypass verifyWrite 404
        let parentId = a.id;
        if (a.type === 'Page') {
          let gId: string | undefined;
          // 1. Primary Fallback: Extract from the current docs route
          if (typeof window !== 'undefined') {
            try {
              const curr = parseDocsRoute(window.location.pathname + window.location.search);
              gId = curr.groupId || curr.sectionId || undefined;
            } catch {
              // Tree lookup below provides the fallback group.
            }
          }
          // 2. Secondary Fallback: Tree Search (for established documents)
          if (!gId) {
            (
              /**
               * Finds the containing group for a selected leaf in the navigation tree.
               *
               * @param nodes Tree nodes searched at this level.
               * @param tgtLeafId Leaf ID or path being resolved.
               * @param currGroupId Group ID inherited from the current branch.
               *
               * @returns `true` when the leaf is found and its parent group is assigned.
               */
              function findGroup(nodes: Tree[], tgtLeafId: string, currGroupId?: string): boolean {
                for (const n of nodes) {
                  if (n.type === 'leaf' && (n.origName === tgtLeafId || n.path === tgtLeafId)) {
                    gId = currGroupId;
                    return true;
                  }
                  if (n.type === 'branch' && n.children)
                    if (findGroup(n.children, tgtLeafId, n.origName)) return true;
                }
                return false;
              }
            )(tree, a.id);
          }
          if (gId) parentId = gId;
        }
        const writeRes = await actions.write.doc
          .editor({ path: newId, title: query, source: 'This leaf is empty.', parentId })
          .catch((e) => ({ data: null, error: e }));
        if (writeRes.error) throw writeRes.error;
        if (
          writeRes.data &&
          typeof writeRes.data === 'object' &&
          'path' in writeRes.data &&
          typeof writeRes.data.path === 'string'
        )
          finalPath = writeRes.data.path;
        finalTitle = query;
        await new Promise((r) => setTimeout(r, 1500));
      } catch (err) {
        notify({
          error: err instanceof Error ? err : new Error('Creation failed'),
          fallback: 'Failed to create leaf.',
        });
        setIsCreating(false);
        return;
      }
      setIsCreating(false);
    }
    // Pass the exact path without forcing it into a fake `/docs/` URL structure
    await addRemote(finalPath, 'page', a.id, finalTitle);
    setAddMode(null);
    setQuery('');
  };

  // RENDERS
  return (
    <DocsErrBoundary
      name="Sidebar"
      fallback={() => (
        <Sidebar className="not-prose z-50 overflow-y-auto p-4">
          <AlertError
            description="An unexpected error occurred while rendering the sidebar panel. The remaining workspace continues to function."
            title="Sidebar render crash"
          />
        </Sidebar>
      )}
    >
      <Sidebar
        {...sidebarAttrs}
        sticky
        className="not-prose bg-primary-2 p-2"
        onClick={() => {
          // Prevent clearing while a dialog is open.
          if (inputDlg?.open || hueDlg?.open || delTgt) return;
          if (selLeaves.length > 0) clearSelection();
        }}
      >
        {/* STYLE */}
        <style
          dangerouslySetInnerHTML={{
            __html: ` [data-sidebar="sidebar"], [data-sidebar="sidebar"][data-mobile="true"], [data-mobile="true"] .bg-sidebar, .bg-sidebar { background-color: rgb(var(--primary-2)) !important; } `,
          }}
        />
        {/* DIALOGS */}
        <ExportDialog
          target={exportTgt}
          setTarget={setExportTgt}
          disabled={loading || transitioning}
          onExport={async (t, s, a) => {
            const v = t.paths;
            const r = t.rootDir;
            const f = t.filename;
            const o = s;
            const d = a;
            const n = t.nodeIds || [];
            console.info('[archive] start', {
              paths: v,
              rootDir: r,
              filenameBase: f,
              opts: o,
              nodeIds: n,
            });
            if (!v?.length && !r) throw new Error('No docs files found to download.');
            let allPaths: string[] = v && v.length > 0 ? [...v] : [];
            const isMdFile = HygieneRegex.REGEX_MD_MDX_I_REGEX().test(r) || !r.includes('.');
            if (allPaths.length === 0) {
              if (isMdFile) {
                if (isIndexFile(r)) {
                  const dir = dirname(r);
                  const { data: entries, error: listErr } = await actions.read.doc.list({
                    type: 'folderEntries',
                    path: dir === '.' ? '' : dir,
                  });
                  if (listErr || !entries)
                    throw listErr || new Error('Failed to fetch structural archive entries.');
                  allPaths = (entries as string[]).filter((p) => p === r || dirname(p) === dir);
                } else allPaths = [r];
              } else {
                const { data: entries, error: listErr } = await actions.read.doc.list({
                  type: 'folderEntries',
                  path: r === '.' ? '' : r,
                });
                if (listErr || !entries)
                  throw listErr || new Error('Failed to fetch structural archive entries.');
                allPaths = entries as string[];
              }
            }
            if (isMdFile && !allPaths.includes(r)) allPaths.push(r);
            const attchPaths: string[] = [];
            const assetNameMap = new Map<string, string>();
            // Create a combined list of paths explicitly for fetching attachments
            await Promise.allSettled(
              [...new Set([...allPaths, ...n])].map(async (p) => {
                const c = p.split('?')[0] || p;
                if (HygieneRegex.REGEX_MD_MDX_I_REGEX().test(c) || !c.includes('.')) {
                  try {
                    const { data: atts, error: err } = await actions.read.doc.attachments({
                      path: p,
                    });
                    if (!err && Array.isArray(atts)) {
                      for (const att of atts) {
                        if (
                          att &&
                          typeof att === 'object' &&
                          'path' in att &&
                          typeof att.path === 'string'
                        ) {
                          if ('name' in att && typeof att.name === 'string') {
                            assetNameMap.set(att.path, att.name);
                            assetNameMap.set(att.path.split('?')[0] || att.path, att.name);
                          }
                          if (!allPaths.includes(att.path) && !attchPaths.includes(att.path))
                            attchPaths.push(att.path);
                        }
                      }
                    } else if (err)
                      console.warn(`[archive] Error fetching attachments for ${p}:`, err);
                  } catch (e) {
                    console.error(`[archive] Exception fetching attachments for ${p}:`, e);
                  }
                }
              }),
            );
            if (attchPaths.length > 0) {
              allPaths.push(...attchPaths);
              allPaths = [...new Set(allPaths)];
            }
            console.info('[archive] discovered paths', {
              allPaths,
              attachmentPaths: attchPaths,
              assetNames: [...assetNameMap.entries()],
            });
            const zip = new (await import('jszip')).default();
            let mergedPdf: PDFDocument | null = null;
            const wantsPdfMerge =
              (o.filters.pdfs && o.merges.pdfs) ||
              (o.filters.images && o.merges.images) ||
              (o.filters.pages && o.merges.pages && o.format === 'pdf');
            console.info('[archive] merge plan', {
              wantsPdfMerge,
              textMerge: o.filters.pages && o.merges.pages && o.format === 'raw',
              pdfMerge: o.filters.pdfs && o.merges.pdfs,
            });
            if (wantsPdfMerge) {
              const { PDFDocument } = await import('pdf-lib');
              mergedPdf = await PDFDocument.create();
            }
            const gJson: Record<
              string,
              { title: string; source: string; description?: string; [key: string]: unknown }[]
            > = {};
            const textJson: { path: string; filename: string; value: string }[] = [];
            const failures: { filename: string; path: string; reason: string }[] = [];
            // Helper to accurately identify file types, prioritizing Sanity's explicit filename when available
            /**
             * Matches an extension against the path or Sanity's mapped asset filename.
             *
             * @param p Asset URL or path being classified.
             * @param regex Extension pattern to test against the URL or mapped filename.
             *
             * @returns Whether either available name matches the requested extension.
             */
            const isExtMatch = (p: string, regex: RegExp) => {
              if (regex.test(p.split('?')[0] || p)) return true;
              const filename = assetNameMap.get(p.split('?')[0] || p);
              if (filename && regex.test(filename)) return true;
              return false;
            };
            const mdPaths: string[] = [];
            const textPaths: string[] = [];
            const pdfPaths: string[] = [];
            const imgPaths: string[] = [];
            const ytPaths: string[] = [];
            const refPaths: string[] = [];
            const otherPaths: string[] = [];
            for (const p of allPaths) {
              const c = p.split('?')[0] || p;
              const isTsDoc = p.includes(`${docsRootPath()}/tsdocs/`);
              const isHttp = p.startsWith('http');
              const noDot = !assetNameMap.has(p) && !c.includes('.');
              if (!isHttp && !isTsDoc && (HygieneRegex.REGEX_MD_MDX_I_REGEX().test(c) || noDot))
                mdPaths.push(p);
              let matched = false;
              if (
                !isHttp &&
                !isTsDoc &&
                (/\.(md|mdx|txt|json|cpp|c|h|hpp|js|jsx|ts|tsx|astro|yaml|yml|xml|csv|html|css|scss|sh|py|java|rs|go|rb|swift)$/i.test(
                  assetNameMap.get(c) || c,
                ) ||
                  noDot)
              ) {
                textPaths.push(p);
                matched = true;
              }
              if (isExtMatch(p, HygieneRegex.REGEX_PDF_I_REGEX())) {
                pdfPaths.push(p);
                matched = true;
              }
              if (isExtMatch(p, HygieneRegex.REGEX_PNG_JPE_G_GIF_WEBP_SVG_AVIF_I_REGEX_2())) {
                imgPaths.push(p);
                matched = true;
              }
              if (
                p.endsWith('youtube_transcripts.json') ||
                p.includes('youtube.com/') ||
                p.includes('youtu.be/')
              ) {
                ytPaths.push(p);
                matched = true;
              }
              if (isTsDoc) {
                refPaths.push(p);
                matched = true;
              }
              if (!matched) otherPaths.push(p);
            }
            const tasks: {
              path: string;
              type: keyof DocsExportOpts['filters'];
            }[] = [];
            if (o.filters.pages) textPaths.forEach((p) => tasks.push({ path: p, type: 'pages' }));
            if (o.filters.pdfs) pdfPaths.forEach((p) => tasks.push({ path: p, type: 'pdfs' }));
            if (o.filters.images) imgPaths.forEach((p) => tasks.push({ path: p, type: 'images' }));
            if (o.filters.youtube) ytPaths.forEach((p) => tasks.push({ path: p, type: 'youtube' }));
            if (o.filters.tsdocs) refPaths.forEach((p) => tasks.push({ path: p, type: 'tsdocs' }));
            if (o.filters.other) otherPaths.forEach((p) => tasks.push({ path: p, type: 'other' }));
            console.info('[archive] classified tasks', {
              total: tasks.length,
              tasks,
              textPaths,
              pdfPaths,
              imgPaths,
              otherPaths,
            });
            if (tasks.length === 0) throw new Error('No files match the selected filters.');
            let completed = 0;
            /**
             * Updates the update Progress for the docs.
             *
             */
            const updateProgress = () => {
              completed++;
              console.info('[archive] progress', {
                completed,
                total: tasks.length,
                percent: Math.round((completed / tasks.length) * 100),
              });
              if (d) d(Math.round((completed / tasks.length) * 100));
            };
            /**
             * Converts a source path or URL into a safe local filename.
             *
             * @param p - Source path or URL being normalized.
             * @param forceExt - Optional file extension to apply to the result.
             *
             * @returns A normalized relative filename, falling back to `untitled-file` when needed.
             */
            const resPath = (p: string, forceExt?: string) => {
              let rel = p;
              if (assetNameMap.has(p.split('?')[0] || p))
                rel = assetNameMap.get(p.split('?')[0] || p)!;
              else if (rel.startsWith('http://') || rel.startsWith('https://')) {
                try {
                  const urlObj = new URL(rel);
                  let baseName = urlObj.pathname.split('/').pop() || 'downloaded-file';
                  if (urlObj.search) {
                    const sQuery = urlObj.search
                      .replace(/[^a-zA-Z0-9]/g, '-')
                      .replace(HygieneRegex.REGEX_G_REGEX_3(), '-')
                      .replace(HygieneRegex.REGEX_G_REGEX_20(), '');
                    if (sQuery) baseName = `${baseName}-${sQuery}`;
                  }
                  rel = baseName;
                } catch {
                  rel =
                    rel
                      .split('/')
                      .pop()
                      ?.replace(/[^a-zA-Z0-9.-]/g, '-') || 'downloaded-file';
                }
              } else {
                if (!isMdFile && p.startsWith(`${r}/`)) rel = p.slice(r.length + 1);
                else if (isMdFile) rel = p.split('/').pop() || p;
              }
              if (o.flatten) {
                if (/(?:\/|^)index\.[^.]+$/i.test(p) && p.includes('/')) {
                  const parts = p.split('/');
                  rel = `${parts[parts.length - 2]}${p.match(HygieneRegex.REGEX_PATTERN_REGEX())?.[0] || ''}`;
                } else rel = p.split('/').pop() || rel;
              }
              if (forceExt) {
                if (rel.match(HygieneRegex.REGEX_A_Z0_9_I_REGEX_2()))
                  rel = rel.replace(HygieneRegex.REGEX_A_Z0_9_I_REGEX_2(), forceExt);
                else rel = `${rel}${forceExt}`;
              }
              return rel || 'untitled-file';
            };
            /**
             * Loads an asset's bytes and content type from the local host or a remote URL.
             *
             * @param p - Local asset path or remote URL to fetch.
             *
             * @returns The asset bytes and response content type, or `null` when loading fails.
             */
            const fetchAssetData = async (
              p: string,
            ): Promise<{
              buffer: ArrayBuffer;
              contentType: string;
            } | null> => {
              if (HygieneRegex.REGEX_HTTPS_I_REGEX().test(p)) {
                try {
                  console.info('[archive] fetching remote asset directly', { path: p });
                  const res = await fetch(p, { signal: AbortSignal.timeout(20000) });
                  if (res.ok) {
                    const buffer = await res.arrayBuffer();
                    console.info('[archive] remote asset fetched directly', {
                      path: p,
                      bytes: buffer.byteLength,
                    });
                    return { buffer, contentType: res.headers.get('content-type') || '' };
                  }
                  console.warn('[archive] direct remote asset fetch failed; trying server proxy', {
                    path: p,
                    status: res.status,
                  });
                } catch (err) {
                  console.warn('[archive] direct remote asset fetch threw; trying server proxy', {
                    path: p,
                    err,
                  });
                }
              }
              const { data, error } = await actions.read.asset.get({ path: p });
              if (error || !data) {
                console.error('[archive] Failed to fetch asset through Docs read action', {
                  path: p,
                  error,
                });
                throw error || new Error('Failed to read asset');
              }
              console.info('[archive] asset fetched', { path: p, bytes: data.byteLength });
              return { buffer: data, contentType: '' };
            };
            for (const task of tasks) {
              const { path: p, type } = task;
              console.info('[archive] processing task', {
                path: p,
                type,
                filename: assetNameMap.get(p.split('?')[0] || p),
                merge: o.merges[type as keyof typeof o.merges],
              });
              if (type === 'pages' && !mdPaths.includes(p)) {
                try {
                  const res = await fetchAssetData(p);
                  if (res) {
                    if (o.merges.pages)
                      textJson.push({
                        path: p,
                        filename: resPath(p),
                        value: new TextDecoder().decode(res.buffer),
                      });
                    else zip.file(resPath(p), res.buffer);
                    console.info('[archive] text attachment processed', {
                      path: p,
                      filename: resPath(p),
                      bytes: res.buffer.byteLength,
                      merged: o.merges.pages,
                    });
                  }
                } catch (e) {
                  console.error(`[archive] Error fetching text attachment for ${p}:`, e);
                  failures.push({
                    filename: assetNameMap.get(p.split('?')[0] || p) || resPath(p),
                    path: p,
                    reason: e instanceof Error ? e.message : String(e),
                  });
                }
              } else if (type === 'pages') {
                if (o.format === 'pdf') {
                  try {
                    const { data: routeData } = await actions.read.util.pathname({
                      path: p,
                    });
                    if (routeData) {
                      const url = `${window.location.origin}${routeData}`;
                      const { data, error } = await actions.read.external.pdf({ url });
                      if (!error && data && data.pdfBase64) {
                        const byteChars = atob(data.pdfBase64);
                        const byteNums = new Array(byteChars.length);
                        for (let i = 0; i < byteChars.length; i++)
                          byteNums[i] = byteChars.charCodeAt(i);
                        const byteArray = new Uint8Array(byteNums);
                        if (o.merges.pages && mergedPdf) {
                          const { PDFDocument } = await import('pdf-lib');
                          const pdfDoc = await PDFDocument.load(byteArray);
                          (await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices())).forEach(
                            (p) => mergedPdf.addPage(p),
                          );
                        } else {
                          zip.file(resPath(p, '.pdf'), byteArray);
                        }
                      } else if (error)
                        console.error(`[archive] PDF Conversion Error for ${url}:`, error);
                    }
                  } catch (e) {
                    console.error(`[archive] Pages -> PDF exception for ${p}:`, e);
                  }
                } else {
                  const { data, error } = await actions.read.doc.get({ path: p });
                  if (!error && data) {
                    const doc = data as Md;
                    const fm = ['---'];
                    if (doc.title)
                      fm.push(
                        `title: "${doc.title.replace(HygieneRegex.REGEX_G_REGEX_5(), '\\"')}"`,
                      );
                    if (doc.description)
                      fm.push(
                        `description: "${doc.description.replace(HygieneRegex.REGEX_G_REGEX_5(), '\\"')}"`,
                      );
                    fm.push('---');
                    let localSrc = typeof doc.source === 'string' ? doc.source : '';
                    localSrc = localSrc.replace(/\]\((http[^)]+)\)/g, (m, l) => {
                      const basename = l.split('/').pop()?.split('?')[0];
                      return basename ? `](${basename})` : m;
                    });
                    localSrc = localSrc.replace(/src=["'](http[^"']+)["']/g, (m, l) => {
                      const basename = l.split('/').pop()?.split('?')[0];
                      return basename ? `src="${basename}"` : m;
                    });
                    if (o.merges.pages) {
                      let relPath = p;
                      if (!isMdFile && p.startsWith(`${r}/`)) relPath = p.slice(r.length + 1);
                      else if (isMdFile) relPath = p.split('/').pop() || p;
                      const dir = relPath.includes('/')
                        ? relPath.substring(0, relPath.lastIndexOf('/'))
                        : '.';
                      const fname = relPath.split('/').pop() || '';
                      const key =
                        dir === '.' ? fname.replace(HygieneRegex.REGEX_PATTERN_REGEX(), '') : dir;
                      if (!gJson[key]) gJson[key] = [];
                      let src = typeof doc.source === 'string' ? doc.source : '';
                      src = src.replace(/\]\((?!http|#)([^)]+)\)/g, (m, l) => {
                        const basename = l.split('/').pop();
                        return basename ? `](${basename})` : m;
                      });
                      src = src.replace(/src=["'](?!http|#)([^"']+)["']/g, (m, l) => {
                        const basename = l.split('/').pop();
                        return basename ? `src="${basename}"` : m;
                      });
                      gJson[key].push({
                        title: fname,
                        ...(doc.description !== undefined ? { description: doc.description } : {}),
                        source: src,
                      });
                    } else {
                      zip.file(resPath(p, '.mdx'), `${fm.join('\n')}\n\n${localSrc}`);
                    }
                  } else if (error)
                    console.error(`[archive] Error fetching doc content for ${p}:`, error);
                }
              } else if (type === 'pdfs') {
                try {
                  const res = await fetchAssetData(p);
                  if (res && res.buffer) {
                    if (o.merges.pdfs && mergedPdf) {
                      try {
                        const { PDFDocument } = await import('pdf-lib');
                        const pdfDoc = await PDFDocument.load(res.buffer);
                        const copiedPages = await mergedPdf.copyPages(
                          pdfDoc,
                          pdfDoc.getPageIndices(),
                        );
                        copiedPages.forEach((p) => mergedPdf.addPage(p));
                        console.info('[archive] PDF merged', {
                          path: p,
                          pages: copiedPages.length,
                        });
                      } catch (err) {
                        console.error('[archive] PDF merge failed; preserving standalone PDF', {
                          path: p,
                          err,
                        });
                        zip.file(resPath(p, '.pdf'), res.buffer);
                      }
                    } else {
                      zip.file(resPath(p, '.pdf'), res.buffer);
                    }
                  }
                } catch (e) {
                  console.error(`[archive] Exception processing PDF ${p}:`, e, {
                    filename: assetNameMap.get(p.split('?')[0] || p),
                    merge: o.merges.pdfs,
                  });
                  failures.push({
                    filename: assetNameMap.get(p.split('?')[0] || p) || resPath(p),
                    path: p,
                    reason: e instanceof Error ? e.message : String(e),
                  });
                }
              } else if (type === 'images') {
                try {
                  const res = await fetchAssetData(p);
                  if (res && res.buffer) {
                    if (o.merges.images && mergedPdf) {
                      try {
                        let img: PDFImage | undefined;
                        if (p.match(/\.(jpe?g)$/i)) img = await mergedPdf.embedJpg(res.buffer);
                        else if (p.match(/\.(png)$/i)) img = await mergedPdf.embedPng(res.buffer);
                        if (img) {
                          mergedPdf
                            .addPage([img.width, img.height])
                            .drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
                        } else {
                          console.warn(
                            `[archive] Unsupported image type for PDF merge, zipping standalone: ${p}`,
                          );
                          zip.file(resPath(p), res.buffer);
                        }
                      } catch (e) {
                        console.error(
                          `[archive] Failed to embed image ${p} into PDF, zipping instead:`,
                          e,
                        );
                        zip.file(resPath(p), res.buffer);
                      }
                    } else {
                      zip.file(resPath(p), res.buffer);
                    }
                  }
                } catch (e) {
                  console.error(`[archive] Exception processing Image ${p}:`, e);
                  failures.push({
                    filename: assetNameMap.get(p.split('?')[0] || p) || resPath(p),
                    path: p,
                    reason: e instanceof Error ? e.message : String(e),
                  });
                }
              } else if (type === 'youtube') {
                try {
                  if (p.includes('youtube.com/') || p.includes('youtu.be/')) {
                    const { data: ytData, error: ytErr } = await actions.read.external.youtube({
                      url: p,
                    });
                    if (!ytErr && ytData) {
                      const cTitle = ytData.title || 'video';
                      if (o.merges.youtube) {
                        if (!gJson['youtube']) gJson['youtube'] = [];
                        gJson['youtube'].push({
                          title: cTitle as string,
                          source: (ytData.transcript as string) || '',
                        });
                      } else {
                        zip.file(
                          resPath(`${sanitizeName(cTitle as string)}.txt`),
                          (ytData.transcript as string) || '',
                        );
                      }
                    } else if (ytErr)
                      console.error(`[archive] Error fetching YouTube transcript for ${p}:`, ytErr);
                  } else {
                    const res = await fetchAssetData(p);
                    if (res && res.buffer) {
                      const videos = JSON.parse(new TextDecoder().decode(res.buffer)) as {
                        title?: string;
                        sourceUrl?: string;
                      }[];
                      if (Array.isArray(videos)) {
                        for (const video of videos) {
                          if (video.sourceUrl) {
                            const { data: ytData, error: ytErr } =
                              await actions.read.external.youtube({
                                url: video.sourceUrl,
                              });
                            if (!ytErr && ytData) {
                              const cTitle = ytData.title || video.title || 'video';
                              if (o.merges.youtube) {
                                if (!gJson['youtube']) gJson['youtube'] = [];
                                gJson['youtube'].push({
                                  title: cTitle as string,
                                  source: (ytData.transcript as string) || '',
                                });
                              } else {
                                zip.file(
                                  resPath(`${sanitizeName(cTitle as string)}.txt`),
                                  (ytData.transcript as string) || '',
                                );
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                } catch (e) {
                  console.error(`[archive] Exception processing YouTube resource ${p}:`, e);
                }
              } else if (type === 'tsdocs') {
                try {
                  const scope = p.match(HygieneRegex.REGEX_DOCS_TSDOCS_REGEX())?.[1] ?? p;
                  const { data: tsData, error: tsErr } = await actions.read.tsdocs({
                    scope,
                  });
                  if (!tsErr && tsData && tsData.docs) {
                    const items = tsData.docs as {
                      slug: string;
                      title: string;
                      body: string;
                    }[];
                    if (o.merges.tsdocs) {
                      gJson['tsdocs'] = [
                        ...(Array.isArray(gJson['tsdocs']) ? gJson['tsdocs'] : []),
                        ...items.map((d) => ({ title: d.title, slug: d.slug, source: d.body })),
                      ];
                    } else {
                      zip.file(
                        resPath(
                          `${sanitizeName(scope.replace(HygieneRegex.REGEX_G_REGEX_10(), '-'))}.json`,
                        ),
                        JSON.stringify(
                          items.map((d) => ({ title: d.title, slug: d.slug, source: d.body })),
                          null,
                          2,
                        ),
                      );
                    }
                  } else if (tsErr)
                    console.error(`[archive] Error fetching TSDocs for scope ${scope}:`, tsErr);
                } catch (e) {
                  console.error(`[archive] Exception processing TSDocs ${p}:`, e);
                }
              } else {
                try {
                  const res = await fetchAssetData(p);
                  if (res && res.buffer) {
                    let tgtPath = resPath(p);
                    if (!HygieneRegex.REGEX_A_Z0_9_I_REGEX_2().test(tgtPath)) {
                      let forcedExt = '';
                      if (res.contentType.includes('application/pdf')) forcedExt = '.pdf';
                      else if (res.contentType.includes('image/jpeg')) forcedExt = '.jpg';
                      else if (res.contentType.includes('image/png')) forcedExt = '.png';
                      else if (res.contentType.includes('image/webp')) forcedExt = '.webp';
                      else if (res.contentType.includes('application/json')) forcedExt = '.json';
                      else {
                        const arr = new Uint8Array(res.buffer.slice(0, 4));
                        if (
                          arr[0] === 0x25 &&
                          arr[1] === 0x50 &&
                          arr[2] === 0x44 &&
                          arr[3] === 0x44
                        )
                          forcedExt = '.pdf';
                      }
                      if (forcedExt) tgtPath = resPath(p, forcedExt);
                      if (forcedExt === '.pdf' && o.merges.pdfs && mergedPdf) {
                        const { PDFDocument } = await import('pdf-lib');
                        const pdfDoc = await PDFDocument.load(res.buffer);
                        (await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices())).forEach((p) =>
                          mergedPdf.addPage(p),
                        );
                        updateProgress();
                        continue;
                      }
                    }
                    zip.file(tgtPath, res.buffer);
                  }
                } catch (e) {
                  console.error(`[archive] Exception processing Other attachment ${p}:`, e);
                  failures.push({
                    filename: assetNameMap.get(p.split('?')[0] || p) || resPath(p),
                    path: p,
                    reason: e instanceof Error ? e.message : String(e),
                  });
                }
              }
              updateProgress();
            }

            // FINALISE MERGES
            // Write distinct JSON files for merged categories to prevent structural collisions
            // and isolate domain concerns when consumed by external tools.
            if (o.merges.tsdocs && gJson['tsdocs']) {
              zip.file(`${f}-tsdocs.json`, JSON.stringify(gJson['tsdocs'], null, 2));
              delete gJson['tsdocs'];
            }
            if (o.merges.youtube && gJson['youtube']) {
              zip.file(`${f}-youtube.json`, JSON.stringify(gJson['youtube'], null, 2));
              delete gJson['youtube'];
            }
            if (o.merges.pages && o.format === 'raw' && Object.keys(gJson).length > 0)
              zip.file(`${f}-mdx.json`, JSON.stringify(gJson, null, 2));
            if (o.merges.pages && textJson.length > 0)
              zip.file(`${f}-text.json`, JSON.stringify(textJson, null, 2));
            console.info('[archive] merged text summary', {
              count: textJson.length,
              files: textJson.map((i) => i.filename),
            });
            if (failures.length) {
              console.warn('[archive] export completed with failures', {
                count: failures.length,
                failures,
              });
              toast.warning(
                `${failures.length} attachment${failures.length === 1 ? '' : 's'} failed. See the browser console for details.`,
              );
            } else toast.success('Export completed.');
            if (wantsPdfMerge && mergedPdf && mergedPdf.getPageCount() > 0) {
              try {
                const mergedPdfBytes = await mergedPdf.save();
                zip.file(`${f}-merged.pdf`, mergedPdfBytes);
                console.info('[archive] merged PDF finalized', {
                  pages: mergedPdf.getPageCount(),
                  bytes: mergedPdfBytes.length,
                });
              } catch (e) {
                console.error(`[archive] Error generating Master PDF:`, e);
              }
            }
            const href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
            const link = document.createElement('a');
            link.href = href;
            link.download = `${f}.zip`;
            link.click();
            URL.revokeObjectURL(href);
          }}
        />
        {manageAttTgt ? (
          <Dialog
            open={!!manageAttTgt}
            onOpenChange={(o) => {
              if (!o) {
                setManageAttTgt(null);
                setActive(null);
                setAddMode(null);
                setSelAtts([]);
              }
            }}
          >
            <DialogContent size="xl">
              {/* HEADER */}
              <DialogHeader>
                {a ? (
                  <>
                    <DialogTitle>
                      {manageAttTgt.scope !== 'leaf' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Back to target list"
                          onClick={() => {
                            setActive(null);
                            setAddMode(null);
                            setSelAtts([]);
                          }}
                        >
                          <ArrowLeft className="size-5 text-primary-11" aria-hidden="true" />
                        </Button>
                      )}
                      <span className="truncate">{a.fullTitle || a.title}</span>
                      {addMode && (
                        <span className="shrink-0 font-normal text-primary-11">
                          / {addMode === 'select' ? 'Add Attachment' : `Add ${addMode}`}
                        </span>
                      )}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Manage attachments for {a.fullTitle || a.title}
                    </DialogDescription>
                  </>
                ) : (
                  <>
                    <DialogTitle>
                      Manage Attachments — {cTitle(toNodeLabel(manageAttTgt.title))}
                    </DialogTitle>
                    <DialogDescription>
                      Select a target layer or drag and drop attachments to move them between nodes.
                    </DialogDescription>
                  </>
                )}
              </DialogHeader>
              {/* BODY*/}
              <div
                className="min-h-96 flex-1 overflow-y-auto py-4 outline-none"
                tabIndex={-1}
                onClick={() => {
                  setSelAtts([]);
                }}
              >
                {attchDialogLoading || disabled ? (
                  <div className="flex h-64 items-center justify-center">
                    <Spinner className="size-8 text-primary-10" />
                  </div>
                ) : !a ? (
                  <div className="flex flex-col gap-6">
                    {nodeGroups.map((g, i) => (
                      <div key={g.groupTitle + i} className="space-y-3">
                        {nodeGroups.length > 1 && (
                          <h4 className="text-sm font-semibold uppercase tracking-wider text-primary-11">
                            {g.groupTitle}
                          </h4>
                        )}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {/* Dropping a chip on a card moves it to that card's document. */}
                          {g.nodes.map((n) => (
                            <Card
                              key={n.id}
                              className="flex h-full flex-col transition-colors hover:border-primary-8 hover:bg-primary-3/30"
                              onDragOver={(e) => {
                                e.preventDefault();
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const sPath = e.dataTransfer.getData('application/source-path');
                                const id = e.dataTransfer.getData('application/attachment-id');
                                if (!sPath || !id || sPath === n.id) return;
                                const srcList = atts[sPath] || [];
                                const match = srcList.find((a) => a.id === id);
                                if (!match) return;
                                setAtts((p) => ({
                                  ...p,
                                  [sPath]: srcList.filter((a) => a.id !== id),
                                  [n.id]: [...(p[n.id] || []), match],
                                }));
                                void actions.write.attachment
                                  .move({
                                    sourceDocPath: sPath,
                                    targetDocPath: n.id,
                                    attachmentKey: id,
                                  })
                                  .then(({ error: err }) => {
                                    if (err) {
                                      setAtts({ ...atts });
                                      toast.error('Move failed');
                                      notify({
                                        error: new Error(errorMessage(err, 'Move failed')),
                                        fallback:
                                          'Failed to relocate attachment relational schema node.',
                                      });
                                    }
                                  });
                              }}
                            >
                              <Button
                                variant="ghost"
                                aria-label={`Open ${n.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActive(n);
                                }}
                                className="flex w-full items-center justify-between border-b border-primary-6 bg-primary-3/30 p-3 text-left transition-colors hover:bg-primary-4/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-8"
                              >
                                <p className="flex items-center text-sm font-medium">
                                  {n.type === 'Page' ? (
                                    <Doc
                                      className="mr-2 size-4 text-primary-10"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Catalog
                                      className="mr-2 size-4 text-primary-10"
                                      aria-hidden="true"
                                    />
                                  )}
                                  {n.title}
                                </p>
                              </Button>
                              <div className="flex flex-1 flex-wrap content-start gap-2 p-4">
                                {(atts[n.id] || []).length === 0 ? (
                                  <div className="flex h-12 w-full items-center justify-center opacity-50">
                                    <Upload className="size-6 text-primary-8" aria-hidden="true" />
                                  </div>
                                ) : (
                                  (atts[n.id] || []).map((a) => {
                                    const isSelected = selAtts.some(
                                      (s) => (s.a.id || s.a.path) === (a.id || a.path),
                                    );
                                    return (
                                      <Button
                                        variant="ghost"
                                        key={a.id || a.path}

                                        aria-pressed={isSelected}
                                        aria-label={`Select attachment ${a.name}`}
                                        draggable
                                        onDragStart={(e) => {
                                          e.dataTransfer.setData('application/source-path', n.id);
                                          e.dataTransfer.setData(
                                            'application/attachment-id',
                                            a.id || '',
                                          );
                                          e.dataTransfer.effectAllowed = 'move';
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            toggleSel(e as unknown as React.MouseEvent, n.id, a);
                                          }
                                        }}
                                        onClick={(e) => {
                                          toggleSel(e, n.id, a);
                                        }}
                                        className={cn(
                                          'flex cursor-grab border px-2 py-1 text-xs shadow-sm focus-visible:ring-primary-8',
                                          isSelected
                                            ? 'border-primary-9 bg-primary-5 ring-1 ring-primary-8'
                                            : 'border-primary-6 bg-primary-3',
                                        )}
                                      >
                                        <Doc
                                          className="size-3 shrink-0 text-primary-10"
                                          aria-hidden="true"
                                        />
                                        <span className="max-w-[100px] truncate">{a.name}</span>
                                      </Button>
                                    );
                                  })
                                )}
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {addMode ? (
                      <div className="flex flex-col gap-6">
                        {addMode === 'select' ? (
                          <>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                              {[
                                { Icon: Doc, text: 'Leaf', type: 'page' },
                                { Icon: Doc, text: 'Document', type: 'document' },
                                { Icon: Image, text: 'Image', type: 'image' },
                                { Icon: LogoYoutube, text: 'YouTube', type: 'youtube' },
                                { Icon: AttchsLinkIcon, text: 'Website', type: 'website' },
                                { Icon: Catalog, text: 'TsDocs', type: 'tsdocs' },
                                { Icon: Box, text: 'Other', type: 'other' },
                              ].map(({ Icon: i, text: t, type: v }) => (
                                <Button
                                  variant="ghost"
                                  key={t}

                                  aria-label={`Add ${t}`}
                                  className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-primary-6 bg-transparent p-4 transition-colors hover:border-primary-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-8"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAddMode(v as AttchType | 'page');
                                    setUrl('');
                                    setQuery('');
                                  }}
                                >
                                  <React.Fragment>
                                    {React.createElement(i, {
                                      className: 'size-5 text-primary-11',
                                      'aria-hidden': 'true',
                                    })}
                                  </React.Fragment>
                                  <span className="mt-2 text-sm font-medium text-primary-11">
                                    {t}
                                  </span>
                                </Button>
                              ))}
                            </div>
                          </>
                        ) : addMode === 'page' ? (
                          <div
                            className={DOCS_LAYOUT_CLASSES.spacedStack}
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <Input
                              autoFocus
                              placeholder="Search or type to create..."
                              value={query}
                              onChange={(e) => {
                                setQuery(e.target.value);
                              }}
                            />
                            <div className="flex max-h-64 min-h-24 flex-col overflow-y-auto pr-2">
                              {!query.trim() &&
                                tree.map((n) => (
                                  <Button
                                    key={n.origName}
                                    variant="ghost"
                                    size="sm"
                                    className="mt-0.5 h-auto w-full justify-start py-1.5 pl-6 text-left font-normal text-primary-11 hover:text-primary-12"
                                    onClick={() =>
                                      void attachPage(
                                        n.type === 'leaf' ? n.path || '' : '',
                                        false,
                                        n.title || n.origName,
                                      )
                                    }
                                  >
                                    <span className="truncate">{n.title || n.origName}</span>
                                  </Button>
                                ))}
                              {query.trim() && (
                                <div className="flex flex-col gap-1">
                                  <Button
                                    variant="ghost"
                                    className="mb-2 h-auto w-full justify-start border border-dashed border-primary-6 py-2 text-left text-primary-10 hover:border-primary-8 hover:text-primary-12"
                                    onClick={() => void attachPage('', true)}
                                    disabled={isCreating}
                                  >
                                    <div className={DOCS_LAYOUT_CLASSES.column}>
                                      <span className={DOCS_LAYOUT_CLASSES.controlTitle}>
                                        {isCreating ? 'Creating...' : `Create "${query}"`}
                                      </span>
                                      <span className="text-xs opacity-70">
                                        Create page and attach
                                      </span>
                                    </div>
                                  </Button>
                                  {filteredLeaves.length > 0 &&
                                    filteredLeaves.map((r) => (
                                      <Button
                                        key={r.path}
                                        variant="ghost"
                                        className="h-auto w-full justify-start py-2 text-left"
                                        onClick={() => void attachPage(r.path, false, r.title)}
                                      >
                                        <div className={DOCS_LAYOUT_CLASSES.column}>
                                          <span className={DOCS_LAYOUT_CLASSES.controlTitle}>
                                            {r.title}
                                          </span>
                                          <span className="text-xs text-primary-11 opacity-70">
                                            {r.breadcrumb ? `${r.breadcrumb} / ${r.path}` : r.path}
                                          </span>
                                        </div>
                                      </Button>
                                    ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div
                            className={DOCS_LAYOUT_CLASSES.spacedStack}
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            {!['youtube', 'website', 'tsdocs'].includes(addMode) && (
                              <Button
                                variant="outline"
                                className="w-full border-dashed py-8"
                                onClick={() => fileRef.current?.click()}
                              >
                                <Upload className="mr-2 size-5" aria-hidden="true" /> Select Files
                              </Button>
                            )}
                            <MappedFormFields
                              layout="contents"
                              fields={[
                                {
                                  id: 'sidebar-attachment-import',
                                  label:
                                    addMode === 'tsdocs' ? 'Select Reference' : 'Import via URL',
                                  labelClassName: 'text-xs font-semibold uppercase text-primary-11',
                                  className: 'gap-2',
                                  control:
                                    addMode === 'tsdocs' ? (
                                      <TsDocsSelect
                                        id="sidebar-attachment-import"
                                        ariaLabel="Select Reference"
                                        variant="inline"
                                        multiple
                                        value={url ? url.split('\n').filter(Boolean) : []}
                                        onChange={(v) => {
                                          setUrl(Array.isArray(v) ? v.join('\n') : v);
                                        }}
                                      />
                                    ) : (
                                      <Textarea
                                        id="sidebar-attachment-import"
                                        autoFocus
                                        placeholder="https://..."
                                        value={url}
                                        onChange={(e) => {
                                          setUrl(e.target.value);
                                        }}
                                        rows={3}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            void addRemote(url, addMode, a.id);
                                          }
                                        }}
                                      />
                                    ),
                                },
                              ]}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="flex min-h-24 flex-wrap content-start gap-3 rounded-md border border-primary-6 bg-primary-2 p-4">
                          {(atts[a.id] || []).length === 0 ? (
                            <Empty variant="compact">No attachments yet.</Empty>
                          ) : (
                            (atts[a.id] || []).map((v) => (
                              <CtxMenu key={v.id || v.path}>
                                <CtxMenuTrigger
                                  className={cn(
                                    'flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs shadow-sm outline-none transition-colors',
                                    selAtts.some((s) => (s.a.id || s.a.path) === (v.id || v.path))
                                      ? 'border-primary-9 bg-primary-5 ring-1 ring-primary-8'
                                      : 'border-primary-6 bg-primary-3',
                                  )}
                                  onClick={(e) => {
                                    toggleSel(e, a.id, v);
                                  }}
                                >
                                  <Doc className="size-3 shrink-0 text-primary-10" />
                                  <span className="max-w-[200px] truncate font-medium">
                                    {v.name}
                                  </span>
                                </CtxMenuTrigger>
                                <CtxMenuContent>
                                  <Menu
                                    actions={[
                                      {
                                        label: 'Copy URL',
                                        icon: <AttchsLinkIcon />,
                                        onSelect: () => {
                                          void navigator.clipboard.writeText(
                                            `${window.location.origin}${docsPath(v.path)}`,
                                          );
                                          toast.success('URL copied');
                                        },
                                      },
                                      ...(v.isMd
                                        ? [
                                            {
                                              icon: <MagicWand />,
                                              label: 'Synthesize Content',
                                              onSelect: () => {
                                                document.dispatchEvent(
                                                  new CustomEvent('docs:synthesize', {
                                                    detail: {
                                                      path: v.path,
                                                      name: v.name,
                                                    },
                                                  }),
                                                );
                                              },
                                            },
                                          ]
                                        : []),
                                    ]}
                                  />
                                </CtxMenuContent>
                              </CtxMenu>
                            ))
                          )}
                        </div>
                      </>
                    )}
                    {/* Uploads the selected local files as attachments to the active document. */}
                    <Input
                      ref={fileRef}
                      type="file"
                      className="hidden"
                      aria-label={`Select files to attach to ${a.title}`}
                      multiple
                      onChange={(e) => {
                        const files = e.currentTarget.files;
                        const tgtPath = a.id;
                        void (async () => {
                          if (!files || files.length === 0 || !tgtPath) return;
                          void runMutation(
                            async () => {
                              const arr = Array.from(files);
                              for (let i = 0; i < arr.length; i++) {
                                const f = arr[i];
                                if (!f) continue;
                                await uploadAssetChunked(f, tgtPath);
                              }
                              await fetchAtts();
                              setAddMode(null);
                              if (fileRef.current) fileRef.current.value = '';
                            },
                            'Upload failed',
                            () => {
                              setAttchDialogLoading(true);
                            },
                            () => {
                              setAttchDialogLoading(false);
                            },
                          );
                        })();
                      }}
                    />
                  </div>
                )}
              </div>
              {/* FOOTER */}
              <DialogFooter className="flex shrink-0 items-center justify-end gap-2 pt-4">
                {a && !addMode && (
                  <Button
                    onClick={() => {
                      setAddMode('select');
                    }}
                  >
                    <Add className={DOCS_LAYOUT_CLASSES.iconBeforeLabel} aria-hidden="true" /> Add
                    Attachment
                  </Button>
                )}
                {a && addMode === 'select' && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setAddMode(null);
                    }}
                  >
                    Cancel
                  </Button>
                )}
                {a && addMode === 'page' && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setAddMode('select');
                      setQuery('');
                    }}
                  >
                    Back
                  </Button>
                )}
                {a && addMode && addMode !== 'select' && addMode !== 'page' && (
                  <>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setAddMode('select');
                      }}
                    >
                      Back
                    </Button>
                    <Button
                      disabled={!url.trim()}
                      onClick={() => void addRemote(url, addMode, a.id)}
                    >
                      Attach
                    </Button>
                  </>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
        <Dialog
          open={assetDialogOpen}
          onOpenChange={(o) => {
            if (assetBusy) return;
            setAssetDialogOpen(o);
            if (!o) setAssetTgt(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Make Asset</DialogTitle>
              <DialogDescription>
                This will replace the page history with one standalone component version.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <MappedFormFields
                fields={[
                  {
                    type: 'select',
                    label: 'Component',
                    labelClassName: 'text-xs text-primary-11',
                    className: 'gap-1.5',
                    ariaLabel: 'Select a component...',
                    value: assetComp,
                    placeholder: 'Select a component...',
                    options: assetChoices.map((c) => ({ value: c.name, label: c.label })),
                    onValueChange: setAssetComp,
                  },
                ]}
              />
              <AlertError
                title="Warning"
                description="Converting this leaf to an asset erases every existing version except the selected component."
              />
            </div>
            <DialogFooter>
              <Button
                variant="ghost"
                disabled={assetBusy}
                onClick={() => {
                  setAssetTgt(null);
                }}
              >
                Cancel
              </Button>
              <Button
                disabled={!assetComp || assetBusy}
                loading={assetBusy}
                onClick={() => void SidebarActions.makeAsset!()}
              >
                Make Asset
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <SidebarComps.PromptDialog
          state={inputDlg}
          setState={setInputDlg}
          disabled={loading || transitioning}
        />
        <SidebarComps.DeleteDialog
          tgt={delTgt}
          setTgt={setDelTgt}
          onConfirm={() => {
            if (!delTgt || transitioning) return;
            const { kind, origNode, slugPath, path, bPath, active: a } = delTgt;
            setDelTgt(null);
            runMutation(
              async () => {
                if (kind === 'section' && origNode) {
                  const sectionPath = slugPath!;
                  let prev: Tree[] = [];
                  setTree((c) => {
                    prev = c;
                    return c.filter(
                      (n) => !(n.type === 'branch' && n.origName === (origNode as Branch).origName),
                    );
                  });
                  const { error: err } = await actions.write.doc.rm({
                    path: sectionPath,
                    type: 'folder',
                  });
                  if (err && !errorMessage(err, '').includes('folder not found')) {
                    setTree(prev);
                    throw err;
                  }
                  await refreshTree();
                  if (cPathname.toLowerCase().startsWith(docsPath(sectionPath).toLowerCase()))
                    navDocs({ href: docsRootPath(), mode: 'view' });
                } else if (kind === 'branch') await rmBranch(path, bPath!, slugPath!);
                else if (kind === 'leaf') await rmLeaf(path, bPath!, !!a);
              },
              `Failed to delete ${kind}.`,
              () => setLoading(true),
              () => setLoading(false),
            );
          }}
          disabled={loading || transitioning}
        />
        <Dialog
          open={hueDlg?.open ?? false}
          onOpenChange={(o) => {
            if (loading || transitioning) return;
            setHueDlg((p) => (p ? { ...p, open: o } : null));
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tree color</DialogTitle>
              <DialogDescription>
                Adjust the hue for this section to customize its appearance.
              </DialogDescription>
            </DialogHeader>
            <MappedFormFields
              layout="contents"
              fields={[
                {
                  label: <span id="tree-hue-label">Hue</span>,
                  labelClassName: 'sr-only',
                  className: 'my-6 gap-0',
                  control: (
                    <Slider
                      aria-label="Hue"
                      aria-labelledby="tree-hue-label"
                      min={0}
                      max={360}
                      step={1}
                      value={[hueDlg?.hue ?? 0]}
                      onValueChange={([v]) => {
                        setHueDlg((p) => (p ? { ...p, hue: v ?? 0 } : null));
                      }}
                      disabled={loading || transitioning}
                      className="w-full [&_[data-slot=slider-range]]:bg-[color:var(--slider-color)] [&_[data-slot=slider-thumb]]:border-[color:var(--slider-color)] [&_[data-slot=slider-thumb]]:bg-[color:var(--slider-color)]"
                      style={
                        {
                          '--slider-color': `hsl(${hueDlg?.hue ?? 0} 65% 55%)`,
                        } as React.CSSProperties
                      }
                    />
                  ),
                },
              ]}
            />
            <DialogFooter>
              <Button
                variant="ghost"
                disabled={loading || transitioning}
                onClick={() => {
                  if (hueDlg?.section)
                    setHueDlg({
                      ...hueDlg,
                      hue: getHue(
                        hueDlg.section.title ||
                          (hueDlg.section.type === 'branch' ? hueDlg.section.origName : ''),
                      ),
                    });
                }}
              >
                Reset
              </Button>
              <Button
                disabled={loading || transitioning}
                loading={loading}
                onClick={() => {
                  SidebarActions.saveHue();
                }}
              >
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* HEADER */}
        <SidebarHeader className="print:hidden" data-docs-navigation="true">
          {/* Keep the original single-brand header; site description is optional. */}
          <a className="font-serif text-2xl hover:italic hover:tracking-tight" href={homePath}>
            {siteTitle}
          </a>
          {siteDesc && <p className="m-0 mt-1 line-clamp-1 text-sm text-primary-11">{siteDesc}</p>}
          {(sects.length > 0 || permission === 'write') && (
            <div className="mt-2 flex min-w-0 flex-1 items-center rounded-md transition-opacity">
              <Select
                disabled={transitioning}
                open={sectionOpen}
                onOpenChange={setSectionOpen}
                value={aViewed ? aViewed.origName : ''}
                onValueChange={async (v) => {
                  if (v === '__add_section__') {
                    setTimeout(() => {
                      addSection();
                    }, 0);
                    return;
                  }
                  if (aViewed?.origName === v) return;
                  setViewedSecId(v);
                }}
              >
                <CtxMenu>
                  <CtxMenuTrigger asChild>
                    <SelectTrigger
                      className="w-full"
                      aria-label="Tree"
                      data-docs-navigation="true"
                      onPointerDown={(e) => {
                        if (e.button === 0) setSectionOpen(true);
                      }}
                    >
                      <SelectVal placeholder="Tree">
                        {aViewed && (
                          <span className={cn(!sidebarTreeMatchesPage && 'opacity-50')}>
                            {cTitle(toNodeLabel(aViewed.title || aViewed.origName))}
                          </span>
                        )}
                      </SelectVal>
                    </SelectTrigger>
                  </CtxMenuTrigger>
                  {aViewed && (
                    <CtxMenuContent>
                      <Menu actions={SidebarActions.renderSects!(aViewed)} />
                    </CtxMenuContent>
                  )}
                </CtxMenu>
                <SelectContent className="w-[var(--radix-select-trigger-width)] shadow-lg">
                  {sects.map((s) => {
                    if (s.simulated)
                      return (
                        <SelectItem
                          key={s.origName}
                          value={s.origName}
                          icon={
                            <span
                              aria-hidden="true"
                              className="size-3.5 rounded-[3px]"
                              style={{
                                backgroundColor: `hsl(${getHue(s.title || 'New Tree')} 65% 55%)`,
                              }}
                            />
                          }
                          className="data-[state=checked]:text-primary-10 dark:data-[state=checked]:text-primary-12"
                        >
                          <span className={cn(!sidebarTreeMatchesPage && 'opacity-50')}>
                            {s.title || 'New Tree'}
                          </span>
                        </SelectItem>
                      );
                    return (
                      <SelectItem
                        key={s.origName}
                        value={s.origName}
                        icon={
                          <span
                            aria-hidden="true"
                            className="size-3.5 rounded-[3px]"
                            style={{
                              backgroundColor: `hsl(${hueDlg?.open && hueDlg.section.origName === s.origName ? hueDlg.hue : getHue(s.title || s.origName, s.hue)} 65% 55%)`,
                            }}
                          />
                        }
                        className="data-[state=checked]:text-primary-10 dark:data-[state=checked]:text-primary-12"
                      >
                        <span className={cn(!sidebarTreeMatchesPage && 'opacity-50')}>
                          {cTitle(toNodeLabel(s.title || s.origName))}
                        </span>
                      </SelectItem>
                    );
                  })}
                  {permission === 'write' && (
                    <>
                      {sects.length > 0 && !sects[0]?.simulated && <Separator className="my-1" />}
                      <SelectItem
                        value="__add_section__"
                        icon={<Add className="size-4" />}
                        className="font-medium text-primary-11 data-[state=checked]:text-primary-10 dark:data-[state=checked]:text-primary-12"
                      >
                        <span>Add tree</span>
                      </SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}
        </SidebarHeader>
        {/* TOC */}
        <CtxMenu>
          <CtxMenuTrigger className="flex min-h-0 flex-1 flex-col outline-none">
            <SidebarContent className={DOCS_LAYOUT_CLASSES.flexScrollArea}>
              <SidebarMenu>
                {children.map((n) => (
                  <TreeComponent
                    key={getStableKey(n)}
                    bPath={aViewed?.origName ?? ''}
                    node={n}
                    ctx={treeCtx}
                    siblings={children}
                  />
                ))}
              </SidebarMenu>
            </SidebarContent>
          </CtxMenuTrigger>
          {permission === 'write' && aViewed && (
            <CtxMenuContent>
              <Menu
                actions={[
                  {
                    disabled: actionDisabled,
                    icon: <Add />,
                    label: 'Add branch',
                    onSelect: () => {
                      if (aViewed.simulated)
                        addSection({
                          title: 'Create Tree',
                          description: 'Create a tree first to hold the new branch.',
                        });
                      else treeCtx.addGroup(aViewed.origName, aViewed.origName);
                    },
                  },
                ]}
              />
            </CtxMenuContent>
          )}
        </CtxMenu>
        {/* USER */}
        <SidebarFooter className="!flex-row justify-between">
          <div
            className="mr-auto flex min-w-0 items-center gap-2 pl-0 text-sm text-primary-11"
            title={userLabel}
          >
            <Avatar size="sm" aria-label={userLabel}>
              {userData?.image ? <AvatarImg src={userData.image} alt={userLabel} /> : null}
              <AvatarFallback>
                {userData ? (
                  (userData.name ?? userData.email ?? '?')
                    .split(/[\s@._-]+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join('') || '?'
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none">
                    <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M5.5 20c.55-3.6 2.9-5.5 6.5-5.5s5.95 1.9 6.5 5.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 truncate">{userLabel}</span>
          </div>
          <Button
            variant="primary-underline"
            aria-label="Search (Cmd+K)"
            title="Search (Cmd+K)"
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new Event('docs:open-search'));
            }}
          >
            <Search /> Search
          </Button>
        </SidebarFooter>
        {/* RAIL */}
        <SidebarRail />
      </Sidebar>
    </DocsErrBoundary>
  );
}
