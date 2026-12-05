/**
 * src/components/workspace/tree.tsx
 * Renders and navigates the Docs workspace document tree.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { getDocsHostAdapter } from '../../lib/workspace/host-runtime.js';
import { uploadAssetChunked } from '../../lib/workspace/assets.js';
import { document } from '../../lib/workspace/editor-dom.js';
import { runMutation } from '../../lib/workspace/mutations.js';
import {
  $unsavedDrafts,
  clearTransition,
  memoryDrafts,
  resetEditorMounts,
  setTransition,
  useAtom,
} from '../../lib/workspace/state.js';
import {
  extractAllNodeIds,
  getStableKey,
  isIndexFile,
  sanitizeName,
} from '../../lib/workspace/tree.js';
import { actions } from '../../lib/runtime/action-proxy.js';
import { toPortableBody } from '../../lib/runtime/leaf.js';
import { cn, notify, warn } from '../../lib/runtime/runtime.js';
import {
  bName,
  cTitle,
  dirname,
  docsPath,
  docsRootPath,
  toNodeLabel,
  toPaths,
} from '../../lib/runtime/shared.js';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

// COMPONENTS
import {
  Button,
  CtxMenu,
  CtxMenuContent,
  CtxMenuItem,
  CtxMenuSeparator,
  CtxMenuSub,
  CtxMenuSubContent,
  CtxMenuSubTrigger,
  CtxMenuTrigger,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  Input,
} from '@terra-symposium/styling/ui';
import * as HygieneRegex from '../../lib/regex.mjs';
import React, { Fragment } from 'react';
import {
  Add,
  ArrowUpRight,
  Box,
  Copy,
  Doc,
  Download,
  Draggable,
  Edit,
  Link as AttchsLinkIcon,
  MagicWand,
  TrashCan,
} from '@carbon/icons-react';
import { ErrBoundary } from '@terra-symposium/boundaries/react';

// DATA
import { REORDER } from '../../lib/runtime/shared.js';

// TYPES
import type { ReactNode, MouseEvent } from 'react';
import type {
  ActionRes,
  TreeMenuAction,
  DragState,
  Leaf,
  Md,
  Mode,
  ReorderDropState,
  Tree,
} from '../../lib/types.js';

/*//////////////////////////////////////////////////
NAVIGATION TREE
//////////////////////////////////////////////////*/

/**
 * Validated interactive literal mappings explicitly capturing action intents.
 */
const UI = {
  add: { doc: 'Add leaf', group: 'Add branch' },
  open: 'bg-primary-3 text-primary-12',
} as const;

/**
 * Renders a standard CtxMenu with support for nested sub-actions and separators.
 *
 * @param actions Ordered menu actions, including labels, optional icons, disabled state, separators, and nested sub-actions.
 *
 * @return The context menu with the supplied actions and any nested menus.
 */
export function Menu({ actions }: { actions: TreeMenuAction[] }): React.JSX.Element {
  return (
    <ErrBoundary name="Menu">
      {actions.map((a, i) => (
        <Fragment key={a.label + i}>
          {a.separator && <CtxMenuSeparator />}
          {a.subActions ? (
            <CtxMenuSub>
              <CtxMenuSubTrigger
                disabled={a.disabled}
                className={a.destructive ? 'text-red-600 focus:text-red-600' : undefined}
              >
                {a.icon} <span>{a.label}</span>
              </CtxMenuSubTrigger>
              <CtxMenuSubContent>
                <Menu actions={a.subActions} />
              </CtxMenuSubContent>
            </CtxMenuSub>
          ) : (
            <CtxMenuItem
              className="px-3"
              disabled={a.disabled}
              intent={a.destructive ? 'destructive' : 'default'}
              onSelect={a.onSelect}
            >
              {a.icon} {a.label}
            </CtxMenuItem>
          )}
        </Fragment>
      ))}
    </ErrBoundary>
  );
}

/**
 * Renders a sidebar row with its navigation target, unsaved state, and current interaction state.
 *
 * @param a Whether this row is selected as the current route.
 * @param contexting Whether the row is currently under a context menu.
 * @param dragging Whether a drag operation is moving this row.
 * @param renaming Whether the row is in its inline rename state.
 * @param n Leaf or branch data rendered by the row.
 * @param trailing Optional controls displayed at the row's trailing edge.
 * @param mode Sidebar mode that determines the available navigation behavior.
 * @param transitioning Whether route navigation is currently in progress.
 *
 * @return The navigation row with asset/PDF targets opening separately from document routes.
 */
function Link({
  active: a,
  contexting = false,
  dragging = false,
  dimmed = false,
  renaming = false,
  node: n,
  trailing,
  mode,
  transitioning = false,
}: {
  active: boolean;
  contexting?: boolean;
  dragging?: boolean;
  dimmed?: boolean;
  renaming?: boolean;
  node: Tree;
  trailing?: ReactNode;
  mode: Mode;
  transitioning?: boolean;
}): React.JSX.Element {
  // NAVIGATION LINK STATE
  const unsaved = useAtom($unsavedDrafts);
  const asset = n.type === 'leaf' && n.asset === true;
  const isDirty =
    n.type === 'leaf' &&
    (unsaved[(n.type === 'leaf' ? n.path : '') ?? ''] ||
      unsaved[(n.type === 'leaf' ? n.url : '') ?? '']);

  // NAVIGATION LINK VIEW
  return (
    <SidebarMenuButton
      asChild
      isActive={a}
      className={cn(
        'group h-auto justify-between py-0 transition-colors',
        contexting && UI.open,
        renaming && 'ring-1 ring-ring',
        isDirty && 'pl-1.5',
      )}
    >
      <div className="flex w-full items-center gap-1">
        {/* display */}
        <a
          href={
            asset ? (n.type === 'leaf' && n.url ? n.url : '') : 'url' in n && n.url ? n.url : ''
          }
          target={asset || (n.type === 'leaf' && n.fileType === 'pdf') ? '_blank' : '_self'}
          rel={asset || (n.type === 'leaf' && n.fileType === 'pdf') ? 'noreferrer' : undefined}
          className={cn(
            'group/tree-leaf flex min-w-0 flex-1 items-center gap-1.5',
            dragging && 'pointer-events-none',
          )}
          draggable={false}
          onDragStart={(e) => {
            e.preventDefault();
          }}
          onClick={async (e: MouseEvent<HTMLAnchorElement>) => {
            if (asset || (n.type === 'leaf' && n.fileType === 'pdf')) return;
            if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            if (getDocsHostAdapter()?.navigationMode === 'document') return;
            e.preventDefault();
            if (a || transitioning || !('url' in n) || !n.url) return;
            if (n.type !== 'leaf') return;
            setTransition('local');
            let data: Md | undefined;
            try {
              const result = (await actions.read.doc.get({
                id: n.origName,
                pathname: n.url,
              })) as ActionRes<Md>;
              if (!result.error) data = result.data;
            } catch {
              // Keep the current document visible when its replacement cannot be loaded.
            }
            if (!data || !Array.isArray(data.content) || typeof data.source !== 'string') {
              clearTransition();
              toast.error('Failed to load document.');
              return;
            }
            resetEditorMounts(n.path, ['root']);
            await new Promise<void>((res) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  res();
                }),
              ),
            );
            const url = new URL(n.url, window.location.origin);
            new URL(window.location.href).searchParams.forEach((v, k) => {
              if (k !== 'mode' && !url.searchParams.has(k)) url.searchParams.set(k, v);
            });
            if (mode !== 'view') url.searchParams.set('mode', mode);
            else url.searchParams.delete('mode');
            // PIPELINE: sidebar navigation carries stored JSON; View never compiles Markdown.
            window.history.pushState(null, '', url.toString());
            const parseDocsRoute = `${url.pathname}${url.search}${url.hash}`;
            // prettier-ignore
            document.dispatchEvent(new CustomEvent('docs:navigate', { detail: { url: parseDocsRoute, pathname: parseDocsRoute, path: n.path, title: data.title || n.title, description: data.description ?? n.description, ...(Array.isArray(n.contributors) ? { contributors: n.contributors } : {}), ...(n.updatedAt ? { updatedAt: n.updatedAt } : {}), source: data.source, content: toPortableBody(data.content), compiledMDX: '' } }));
          }}
        >
          {isDirty && (
            <span
              className="size-1.5 shrink-0 rounded-full bg-yellow-500"
              title="Unsaved changes"
            />
          )}
          <span
            className={cn(
              'line-clamp-1',
              dimmed && 'opacity-50 transition-opacity group-hover/tree-leaf:opacity-100',
            )}
          >
            {cTitle(toNodeLabel(n.title || n.origName))}
          </span>
          {asset && (
            <ArrowUpRight
              className="ml-auto size-3.5 shrink-0 text-primary-10"
              aria-hidden="true"
            />
          )}
        </a>
        {/* handle */}
        {trailing}
      </div>
    </SidebarMenuButton>
  );
}
// Tree interaction controls
/**
 * Encapsulates the drag handler button for consistent visual implementation
 * across branch and leaf levels to reduce boilerplate logic.
 *
 * @param disabled - Disabled state controlling whether drag handle accepts interaction.
 * @param isVisible - Boolean flag controlling drag handle's is visible behaviour.
 * @param onDragStart - Callback invoked for drag start.
 * @param onDragEnd - Callback invoked for drag end.
 *
 * @return The draggable reorder button, hidden or disabled when reordering is unavailable.
 */
function DragHandle({
  disabled,
  isVisible,
  onDragStart,
  onDragEnd,
}: {
  disabled: boolean;
  isVisible: boolean;
  onDragStart: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Reorder item"
      draggable
      className={cn(
        REORDER.handle,
        isVisible && !disabled ? 'opacity-100' : 'opacity-0 disabled:opacity-0',
      )}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
      }}
      onDragStart={(e) => {
        e.stopPropagation();
        onDragStart(e);
      }}
      onDragEnd={onDragEnd}
      title="Drag"
    >
      <Draggable className="size-3" aria-hidden="true" />
    </Button>
  );
}
// Shared navigation tree
/**
 * Shared renderers for leaf and branch entries in the recursive sidebar tree.
 */
const TREE_COMPS = {
  // Leaf node rendering
  /**
   * Renders a leaf row with its navigation, selection, rename, attachment, export, and reorder controls.
   *
   * @param a Whether this leaf is selected as the current route.
   * @param bPath Path of the containing branch used to build tree navigation targets.
   * @param node Leaf metadata and actions rendered by the row.
   * @param ctx Shared sidebar state and operations for creating, uploading, moving, and refreshing entries.
   * @param siblings Neighboring tree entries used to calculate this leaf's reorder position.
   *
   * @returns The interactive sidebar row and its leaf-specific controls.
   */
  Leaf({
    active: a,
    bPath,
    node,
    ctx,
    siblings,
  }: {
    active: boolean;
    bPath: string;
    node: Leaf;
    siblings?: Tree[];
    ctx: {
      creating: boolean;
      transitioning: boolean;
      dimText: boolean;
      drag: DragState | null;
      dState: ReorderDropState | null;
      mode: Mode;
      openCreate: (fPath: string, parentId: string) => void;
      uploadAsLeaf: (
        files: FileList | File[] | null,
        tgtPath: string,
        pos: 'before' | 'after',
        tgtType: 'file' | 'folder',
      ) => Promise<void>;
      mvLeaf: (input: {
        path: string;
        tTarget?: string;
        tpath: string;
        tPosition?: 'after' | 'before';
      }) => Promise<void>;
      shellPermission: 'read' | 'write';
      setDrag: (drag: DragState | null) => void;
      setDState: (state: ReorderDropState | null) => void;
      setHovered: (val: string | null) => void;
      hovered: string | null;
      setInputDlg: (
        dlg: {
          open: boolean;
          title: string;
          description?: string;
          label: string;
          value: string;
          onSave: (val: string) => void;
          onCancel?: () => void;
        } | null,
      ) => void;
      selectedLeaves: string[];
      handleSelect: (path: string, isCmd: boolean, isShift: boolean) => void;
      clearSelection: () => void;
      mergeLeaves: (paths: string[]) => void;
      setDelTarget: React.Dispatch<
        React.SetStateAction<{
          kind: 'section' | 'branch' | 'leaf';
          path: string;
          bPath?: string;
          slugPath?: string;
          active?: boolean;
          title: string;
          origNode?: Tree;
        } | null>
      >;
      setExportTarget: React.Dispatch<
        React.SetStateAction<{
          paths: string[];
          rootDir: string;
          filename: string;
          title: string;
          nodeIds?: string[];
        } | null>
      >;
      setManageAttTgt: React.Dispatch<
        React.SetStateAction<{
          path: string;
          title: string;
          scope: 'section' | 'group' | 'leaf';
          node: Tree;
        } | null>
      >;
      setAssetTarget: React.Dispatch<React.SetStateAction<{ path: string; title: string } | null>>;
      setTree: React.Dispatch<React.SetStateAction<Tree[]>>;
      refreshTree: () => Promise<void>;
    };
  }): React.JSX.Element {
    // LEAF ITEM STATE
    const { creating, drag, dState, mode, shellPermission, hovered } = ctx;
    const [contexting, setContexting] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [isDragOverFile, setIsDragOverFile] = useState(false);
    const fileRef = useRef<HTMLInputElement | null>(null);
    const leafRef = useRef<HTMLLIElement | null>(null);
    const permission = shellPermission === 'write' ? 'write' : node.permission;
    const editable =
      permission === 'write' && !!node.path && (node.fileType === 'md' || node.fileType === 'mdx');
    const path = node.path ?? '';
    const drop = `leaf:${path}`;
    const disabled = creating || renaming || progress !== null;
    const isIdx = isIndexFile(path);
    const [sis, setSis] = useState<
      { id?: string; path: string; name: string; title?: string; isMd: boolean }[]
    >([]);
    const [sisLoading, setSisLoading] = useState(false);
    const isSimulated = (node as Leaf & { simulated?: boolean }).url === docsRootPath();
    const isMultiSel = ctx.selectedLeaves.includes(path);

    // SCROLL ACTIVE TO VIEWPORT TOP
    useEffect(() => {
      if (!a || !leafRef.current) return;
      /**
       * Scrolls the active leaf into view after the sidebar finishes laying out.
       */
      const raise = () => {
        const el = leafRef.current;
        if (!el) return;
        const container = el.closest('.overflow-y-auto');
        if (container) {
          const rects = [container.getBoundingClientRect(), el.getBoundingClientRect()] as const;
          const offset = rects[1].top - rects[0].top;
          if (Math.abs(offset - 16) > 5)
            container.scrollBy({ top: offset - 16, behavior: 'smooth' });
        } else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      const timers = new Set<ReturnType<typeof setTimeout>>();
      timers.add(setTimeout(raise, 50));
      timers.add(setTimeout(raise, 400));
      timers.add(setTimeout(raise, 1000));
      return () => {
        timers.forEach(clearTimeout);
      };
    }, [a]);

    // RESOLVE SISTER FILES (ASSETS)
    useEffect(() => {
      let isActive = true;
      if (contexting && editable && path) {
        setSisLoading(true);
        const dir = dirname(path);
        const siblingByPath = new Map<string, Leaf>();
        for (const sibling of siblings ?? [])
          if (sibling.type === 'leaf' && sibling.path) siblingByPath.set(sibling.path, sibling);
        actions.read.doc
          .list({ path: dir, type: 'folderEntries' })
          .then(({ data: d }) => {
            if (isActive && d && Array.isArray(d)) {
              const sisList: {
                id?: string;
                path: string;
                name: string;
                title?: string;
                isMd: boolean;
              }[] = [];
              for (const p of d as string[]) {
                if (p === path || dirname(p) !== dir) continue;
                const isMd = HygieneRegex.REGEX_MD_MDX_I_REGEX().test(p);
                if (!isIdx && isMd) continue;
                const sNode = siblingByPath.get(p);
                sisList.push({
                  name: bName(p),
                  path: p,
                  ...(sNode && sNode.type === 'leaf' && sNode.title ? { title: sNode.title } : {}),
                  isMd,
                });
              }
              setSis(sisList);
            }
          })
          .catch((e: unknown) => {
            console.error('[DocsTree:sisters] load-failed', { path, error: e });
            toast.error(e instanceof Error ? e.message : 'Failed to load sibling files.');
          })
          .finally(() => {
            if (isActive) setSisLoading(false);
          });
      }
      return () => {
        isActive = false;
      };
    }, [contexting, editable, path, siblings, isIdx]);

    // LEAF ITEM HANDLERS
    const pageActions = {
      renamePage: (): void => {
        if (renaming || !node.path) return;
        const currTitle = cTitle(toNodeLabel(node.title || node.origName)) || bName(node.path);
        setRenaming(true);
        ctx.setInputDlg({
          open: true,
          title: 'Rename Leaf',
          label: 'Leaf title',
          value: currTitle,
          onCancel: () => {
            setRenaming(false);
          },
          onSave: async (nTitle) => {
            ctx.setInputDlg(null);
            if (!nTitle || nTitle === currTitle) {
              setRenaming(false);
              return;
            }
            try {
              const { data: res, error: resErr } = await actions.read.doc.resolvePath({
                path: node.path!,
                title: nTitle,
              });
              if (resErr || !res) throw resErr || new Error('Failed to resolve path');
              const nPath = res.path;
              const { data: optRouteRes } = await actions.read.util.pathname({
                path: nPath,
              });
              const optRoute =
                (optRouteRes as string) || ('url' in node ? node.url : docsRootPath());
              // optimistic UI updates
              // prettier-ignore
              document.dispatchEvent(new CustomEvent('docs:rename', { detail: { nfilepath: nPath, path: node.path!, pathname: optRoute, title: nTitle, isActive: a } }));
              if (a) {
                const url = new URL(window.location.href);
                url.pathname = optRoute;
                window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
              }
              if (nPath !== node.path!) {
                const { data: docData } = await actions.read.doc.get({
                  path: node.path!,
                });
                const { error: err } = await actions.write.doc.commit({
                  cur: node.path!,
                  next: nPath,
                  title: nTitle,
                  source:
                    docData &&
                    typeof docData === 'object' &&
                    'source' in docData &&
                    typeof docData.source === 'string'
                      ? docData.source
                      : '',
                });
                if (err) throw err;
              } else {
                const { error: writeErr } = await actions.write.doc.editor({
                  path: nPath,
                  title: nTitle,
                });
                if (writeErr) throw writeErr;
              }
            } catch (err) {
              toast.error('Failed to rename leaf.');
              // revert on failure
              const origRoute = 'url' in node ? node.url : docsRootPath();
              // prettier-ignore
              document.dispatchEvent(new CustomEvent('docs:rename', { detail: { nfilepath: node.path!, path: node.path!, pathname: origRoute, title: currTitle, isActive: a } }));
              if (a) {
                const url = new URL(window.location.href);
                url.pathname = origRoute;
                window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
              }
              console.error('Rename failed', err);
            } finally {
              setRenaming(false);
            }
          },
        });
      },
      /* Creates a sibling page by reference or by copying the current Markdown source. */
      duplicate: (m: 'reference' | 'content'): void => {
        if (creating || !node.path) return;
        ctx.setInputDlg({
          open: true,
          title: m === 'reference' ? 'Duplicate by Reference' : 'Duplicate by Content',
          label: 'New leaf name',
          value: `${path.split('/').at(-1)?.replace(HygieneRegex.REGEX_MD_MDX_I_REGEX(), '') ?? ''}-copy`,
          onCancel: () => {},
          onSave: (t) =>
            runMutation(async () => {
              const { data: cur, error: readErr } = (await actions.read.doc.get({
                path,
              })) as ActionRes<Md>;
              if (readErr || !cur) throw readErr || new Error('Failed to read doc.');
              const nPath = `${bPath}/${sanitizeName(t)}.mdx`;
              // MDX natively acts as a reference symlink when imported
              let finalSrc = cur.source as string;
              if (m === 'reference')
                finalSrc = `import Reference from './${path.split('/').pop()}';\n\n<Reference />`;
              // find the parent ID directly from bPath to prevent orphaned docs
              const parentIds = bPath.split('/').filter(Boolean);
              // prettier-ignore
              const { data: doc, error: writeErr } = (await actions.write.doc.save({ path: nPath, source: finalSrc, parentId: parentIds.length > 0 ? parentIds[parentIds.length - 1] : undefined, title: t })) as ActionRes<Md>;
              if (writeErr || !doc) throw writeErr || new Error('Failed to write doc.');
              const nLeafPath = doc.path || nPath;
              const nRoute = docsPath([...bPath.split('/').filter(Boolean), nLeafPath].join('/'));
              // 1. Optimistically insert into the sidebar tree to prevent flashing
              ctx.setTree((c) => {
                const nTree = JSON.parse(JSON.stringify(c)) as Tree[];
                const insertionFrames: {
                  nodes: Tree[];
                  index: number;
                }[] = [{ nodes: nTree, index: 0 }];
                while (insertionFrames.length) {
                  const frame = insertionFrames[insertionFrames.length - 1];
                  if (!frame) break;
                  if (frame.index >= frame.nodes.length) {
                    insertionFrames.pop();
                    continue;
                  }
                  const n = frame.nodes[frame.index];
                  frame.index += 1;
                  if (!n) continue;
                  if (n.type === 'leaf' && n.path === path) {
                    // GUARANTEE ORIGINAL KEY: Fallback to a highly unique temp ID so React doesn't share state
                    // prettier-ignore
                    frame.nodes.splice(frame.index, 0, { type: 'leaf', fileType: 'mdx', origName: typeof doc.origName === 'string' ? doc.origName : `temp_l_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, path: nLeafPath, permission: 'write', title: t, description: doc.description || '', url: nRoute, source: finalSrc });
                    break;
                  }
                  if (n.type === 'branch' && n.children)
                    insertionFrames.push({ nodes: n.children, index: 0 });
                }
                return nTree;
              });
              // 2. Navigate smoothly & retain parameterized context IDs
              const tgtUrl = new URL(nRoute, window.location.origin);
              new URL(window.location.href).searchParams.forEach((v, k) => {
                if (k !== 'mode' && !tgtUrl.searchParams.has(k)) tgtUrl.searchParams.set(k, v);
              });
              tgtUrl.searchParams.set('mode', 'edit');
              window.history.pushState(null, '', tgtUrl.toString());
              const ePathname = `${tgtUrl.pathname}${tgtUrl.search}`;
              // 3. Prime memoryDrafts to prevent <Main> from fetching undefined state and crashing React
              memoryDrafts.set(ePathname, {
                source: finalSrc,
                draft: {
                  content: Array.isArray(doc.content) ? doc.content : [],
                  description: doc.description || '',
                  path: nLeafPath,
                  title: t,
                },
                metadata: doc,
              });
              $unsavedDrafts.setKey(ePathname, false);
              // prettier-ignore
              document.dispatchEvent(new CustomEvent('docs:navigate', { detail: { url: ePathname, pathname: ePathname, path: nLeafPath, title: t, description: doc.description || '', source: finalSrc, content: Array.isArray(doc.content) ? doc.content : [], compiledMDX: '' } }));
              ctx.setInputDlg(null);
              // 4. Silently fetch the real Sanity IDs in the background
              setTimeout(() => {
                void ctx.refreshTree();
              }, 2500);
            }, 'Failed to duplicate.'),
        });
      },
    };
    /**
     * Uploads selected files as attachments and updates each file's visible progress.
     *
     * @param files Files chosen for attachment to this leaf.
     */
    const add = async (files: FileList | File[] | null): Promise<void> => {
      if (creating || !files || files.length === 0 || !node.path) return;
      runMutation(
        async () => {
          let totalSize = 0;
          let uploadedSize = 0;
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file) totalSize += file.size;
          }
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (!file) continue;
            const tmpId = `temp-${Date.now()}-${i}`;
            const isMdFile = HygieneRegex.REGEX_MD_MDX_I_REGEX().test(file.name);
            setSis((p) => [...p, { id: tmpId, path: tmpId, name: file.name, isMd: isMdFile }]);
            const finalAsset = await uploadAssetChunked(file, node.path!, {
              onProgress: ({ bytes }) => {
                uploadedSize += bytes;
                setProgress(Math.round((uploadedSize / totalSize) * 100));
              },
            });
            const fPath = finalAsset.path || finalAsset.src || tmpId;
            const nName = fPath.split('/').pop() || file.name;
            setSis((p) => {
              if (p.some((s) => s.name === nName && s.id !== tmpId))
                return p.filter((s) => s.id !== tmpId);
              return p.map((s) =>
                s.id === tmpId ? { ...s, path: fPath, name: nName, isMd: isMdFile } : s,
              );
            });
          }
          toast.success('Files attached successfully.');
        },
        'Failed to upload docs file.',
        () => {
          setProgress(0);
        },
        () => {
          setProgress(null);
          setContexting(false);
          if (fileRef.current) fileRef.current.value = '';
        },
      );
    };

    // SISTER ACTION HANDLERS
    /**
     * Opens a rename prompt and moves the document or asset while keeping the list optimistic.
     */
    const sisterActions = {
      renameSister: (s: { path: string; name: string; isMd: boolean }) => {
        ctx.setInputDlg({
          open: true,
          title: 'Rename Attachment',
          label: 'New name',
          value: s.name.replace(HygieneRegex.REGEX_I_REGEX(), ''),
          onCancel: () => {},
          onSave: (nName) =>
            runMutation(async () => {
              const fileName = {
                extension: s.name.match(HygieneRegex.REGEX_I_REGEX())?.[0] ?? '',
                stem: sanitizeName(nName),
              };
              const nFilename = `${fileName.stem}${fileName.extension}`;
              const dir = dirname(s.path);
              const nPath = `${dir && dir !== '.' ? `${dir}/` : ''}${nFilename}`;
              // optimistic UI update
              setSis((p) =>
                p.map((x) => (x.path === s.path ? { ...x, path: nPath, name: nFilename } : x)),
              );
              ctx.setInputDlg(null);
              try {
                if (s.isMd) {
                  const { data: docData } = await actions.read.doc.get({ path: s.path });
                  const { error } = await actions.write.doc.commit({
                    cur: s.path,
                    next: nPath,
                    source:
                      docData &&
                      typeof docData === 'object' &&
                      'source' in docData &&
                      typeof docData.source === 'string'
                        ? docData.source
                        : '',
                  });
                  if (error) throw error;
                } else {
                  const { data: buf, error: readErr } = await actions.read.asset.get({
                    path: s.path,
                  });
                  if (readErr || !buf) throw readErr || new Error('Failed to read asset');
                  const { error: writeErr } = await actions.write.asset.raw({
                    bytes: buf,
                    path: nPath,
                  });
                  if (writeErr) throw writeErr;
                  await actions.write.doc.rm({
                    path: s.path,
                    type: 'asset',
                    assets: false,
                  });
                }
                toast.success('Renamed successfully');
              } catch (err) {
                // revert on failure
                setSis((p) =>
                  p.map((x) => (x.path === nPath ? { ...x, path: s.path, name: s.name } : x)),
                );
                throw err;
              }
            }, 'Failed to rename attachment.'),
        });
      },
      /* Copies a Markdown attachment to a sibling path and appends the new entry to the list. */
      duplicateSister: async (s: { path: string; name: string; isMd: boolean }) => {
        ctx.setInputDlg({
          open: true,
          title: 'Duplicate Attachment',
          label: 'New name',
          value: `${s.name.replace(HygieneRegex.REGEX_I_REGEX(), '')}-copy`,
          onCancel: () => {},
          onSave: (n) =>
            runMutation(async () => {
              const tgt = { path: s.path, stem: sanitizeName(n) };
              const { data: docData, error: err } = await actions.read.doc.get({
                path: tgt.path,
              });
              if (err || !docData) throw err || new Error('Failed to read doc.');
              const nPath = `${dirname(tgt.path)}/${tgt.stem}.mdx`;
              const { data, error: wErr } = await actions.write.doc.save({
                path: nPath,
                // prettier-ignore
                source:
                  typeof docData === 'object' && 'source' in docData &&
                  typeof docData.source === 'string' ? docData.source
                  : '',
              });
              if (wErr || !data) throw wErr || new Error('Failed to write doc.');
              const sisterDetails = {
                name: nPath.split('/').pop() || '',
                title:
                  typeof data === 'object' && 'title' in data && typeof data.title === 'string'
                    ? data.title
                    : undefined,
              };
              setSis((p) => [
                ...p,
                {
                  path: nPath,
                  name: sisterDetails.name,
                  isMd: true,
                  ...(sisterDetails.title === undefined ? {} : { title: sisterDetails.title }),
                },
              ]);
              ctx.setInputDlg(null);
            }, 'Failed to duplicate.'),
        });
      },
      /* Removes an attachment after confirmation and restores its list entry if deletion fails. */
      deleteSister: async (s: { path: string; name: string; isMd: boolean }) => {
        if (!window.confirm(`Are you sure you want to delete ${s.name}?`)) return;
        const deletion = {
          previousSisters: [...sis],
          remove: (): void => setSis((p) => p.filter((x) => x.path !== s.path)),
          restore: (): void => setSis(deletion.previousSisters),
        };
        deletion.remove();
        runMutation(async () => {
          try {
            const { error } = await actions.write.doc.rm({
              assets: false,
              path: s.path,
              type: s.isMd ? 'doc' : 'asset',
            });
            if (error) throw error;
          } catch (err) {
            deletion.restore();
            throw err;
          }
        }, 'Failed to delete attachment.');
      },
      /* Notifies the host that this attachment should be converted into a document. */
      synthesizeSister: (s: { path: string; name: string }): void => {
        try {
          document.dispatchEvent(
            new CustomEvent('docs:synthesize', {
              detail: { path: s.path, name: s.name },
            }),
          );
        } catch (err) {
          console.error('Synthesis failed', err);
          toast.error(err instanceof Error ? err.message : 'Synthesis failed');
        }
      },
    };

    // LEAF ITEM VIEW
    return (
      <SidebarMenuItem ref={leafRef}>
        {!!node.path && !isSimulated ? (
          <CtxMenu onOpenChange={setContexting}>
            <Input
              ref={fileRef}
              type="file"
              className="hidden"
              aria-label={`Select files to add to ${node.origName || node.path}`}
              multiple
              onChange={(e) => void add(e.currentTarget.files)}
              disabled={disabled}
            />
            <CtxMenuTrigger asChild>
              <div
                data-docs-drop={drop}
                data-docs-parent={bPath}
                className={cn(
                  'relative rounded-md',
                  dState?.key === drop && dState.position === 'before' && REORDER.before,
                  dState?.key === drop && dState.position === 'after' && REORDER.after,
                  (isMultiSel || isDragOverFile) && 'bg-primary-4/50 ring-2 ring-primary-8',
                  progress !== null && 'pointer-events-none opacity-70',
                )}
                onMouseEnter={() => {
                  ctx.setHovered(drop);
                }}
                onMouseLeave={() => {
                  if (ctx.hovered === drop) ctx.setHovered(null);
                }}
                onClickCapture={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) {
                    e.preventDefault();
                    e.stopPropagation();
                    ctx.handleSelect(path, e.metaKey || e.ctrlKey, e.shiftKey);
                  } else if (ctx.selectedLeaves.length > 0) ctx.clearSelection();
                }}
                onDragEnter={(e) => {
                  if (permission === 'write' && !drag && e.dataTransfer.types.includes('Files')) {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragOverFile(true);
                  }
                }}
                onDragOver={(e) => {
                  if (permission !== 'write') return;
                  if (!drag && e.dataTransfer.types.includes('Files')) {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const y = e.clientY - rect.top;
                    if (y < rect.height * 0.25) {
                      if (isDragOverFile) setIsDragOverFile(false);
                      if (dState?.key !== drop || dState.position !== 'before')
                        ctx.setDState({ key: drop, position: 'before' });
                    } else if (y > rect.height * 0.75) {
                      if (isDragOverFile) setIsDragOverFile(false);
                      if (dState?.key !== drop || dState.position !== 'after')
                        ctx.setDState({ key: drop, position: 'after' });
                    } else {
                      if (!isDragOverFile) setIsDragOverFile(true);
                      if (dState?.key === drop) ctx.setDState(null);
                    }
                    return;
                  }
                  if (!drag || drag.kind !== 'leaf') return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (isDragOverFile) setIsDragOverFile(false);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                  if (dState?.key !== drop || dState.position !== pos)
                    ctx.setDState({ key: drop, position: pos });
                }}
                onDragLeave={(e) => {
                  if (isDragOverFile) setIsDragOverFile(false);
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                  if (dState?.key === drop) ctx.setDState(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer.files?.length && !drag) {
                    if (isDragOverFile) {
                      setIsDragOverFile(false);
                      void add(e.dataTransfer.files);
                    } else if (dState?.key === drop) {
                      ctx.setDState(null);
                      void ctx.uploadAsLeaf(
                        e.dataTransfer.files,
                        node.path!,
                        dState.position === 'inside' ? 'after' : dState.position,
                        'file',
                      );
                    }
                    return;
                  }
                  const dPath = e.dataTransfer.getData('application/docs-path');
                  const move =
                    drag ??
                    (e.dataTransfer.getData('application/docs-kind') === 'leaf' && dPath
                      ? { kind: 'leaf' as const, path: dPath }
                      : null);
                  if (!move || move.kind !== 'leaf' || !node.path) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  void ctx.mvLeaf({
                    path: move.path,
                    tPosition: e.clientY < rect.top + rect.height / 2 ? 'before' : 'after',
                    tTarget: node.path,
                    tpath: bPath,
                  });
                  ctx.setDrag(null);
                }}
              >
                <Link
                  active={a}
                  contexting={contexting || dState?.key === drop}
                  dragging={drag?.kind === 'leaf'}
                  dimmed={ctx.dimText}
                  renaming={renaming}
                  node={node}
                  mode={mode}
                  trailing={
                    <div className="flex items-center gap-2">
                      {progress !== null && (
                        <span className="text-xs font-medium text-primary-10">{progress}%</span>
                      )}
                      <DragHandle
                        disabled={disabled}
                        isVisible={hovered === drop}
                        onDragStart={(e) => {
                          ctx.setDrag({ active: a, kind: 'leaf', path });
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('application/docs-kind', 'leaf');
                          e.dataTransfer.setData('application/docs-path', path);
                          e.dataTransfer.setData('application/docs-parent', bPath);
                          e.dataTransfer.setData('text/plain', path);
                        }}
                        onDragEnd={() => {
                          ctx.setDrag(null);
                        }}
                      />
                    </div>
                  }
                />
              </div>
            </CtxMenuTrigger>
            <CtxMenuContent>
              {permission !== 'write' ? (
                <Menu
                  actions={[
                    {
                      icon: <AttchsLinkIcon />,
                      label: 'Copy link',
                      onSelect: () => {
                        void navigator.clipboard.writeText(
                          new URL(node.url || docsPath(path), window.location.origin).href,
                        );
                        toast.success('Link copied');
                      },
                    },
                  ]}
                />
              ) : isMultiSel && ctx.selectedLeaves.length > 1 ? (
                <Menu
                  actions={[
                    {
                      disabled: disabled,
                      icon: <Doc />,
                      label: `Merge ${ctx.selectedLeaves.length} leaves`,
                      onSelect: () => {
                        ctx.mergeLeaves(ctx.selectedLeaves);
                      },
                    },
                    {
                      icon: <TrashCan />,
                      label: 'Clear selection',
                      onSelect: () => {
                        ctx.clearSelection();
                      },
                    },
                  ]}
                />
              ) : (
                <Menu
                  actions={[
                    {
                      disabled: disabled,
                      icon: <AttchsLinkIcon />,
                      label: 'Copy link',
                      onSelect: () => {
                        void navigator.clipboard.writeText(
                          `${window.location.origin}${node.url || ''}`,
                        );
                        toast.success('Link copied');
                      },
                    },
                    {
                      disabled: disabled,
                      icon: <Edit />,
                      label: 'Rename leaf',
                      onSelect: pageActions.renamePage,
                    },
                    {
                      disabled: disabled,
                      icon: <Box />,
                      label: 'Files',
                      subActions: sisLoading
                        ? [{ label: 'Loading...', disabled: true }]
                        : sis.length === 0
                          ? [
                              { label: 'No files', disabled: true },
                              { separator: true, label: 'sep' },
                              {
                                icon: <Add />,
                                label: 'New',
                                onSelect: () => fileRef.current?.click(),
                              },
                            ]
                          : [
                              ...sis.map((s) => ({
                                icon: s.isMd ? <Doc /> : <AttchsLinkIcon />,
                                label: cTitle(toNodeLabel(s.title || s.name)) || s.name,
                                subActions: [
                                  {
                                    icon: <Download />,
                                    label: s.isMd ? 'Download' : 'Open',
                                    onSelect: () => {
                                      if (s.isMd)
                                        void actions.read.doc
                                          .get({ path: s.path })
                                          .then(({ data: d }) => {
                                            if (
                                              typeof window === 'undefined' ||
                                              typeof document === 'undefined'
                                            ) {
                                              warn(
                                                'download',
                                                'Bypass requested execution; environment window context is dead.',
                                              );
                                              return;
                                            }
                                            let dlName = s.name;
                                            if (
                                              !dlName.toLowerCase().endsWith('.md') &&
                                              !dlName.toLowerCase().endsWith('.mdx')
                                            )
                                              dlName += '.mdx';
                                            const href = URL.createObjectURL(
                                              new Blob(
                                                [
                                                  d &&
                                                  typeof d === 'object' &&
                                                  'source' in d &&
                                                  typeof d.source === 'string'
                                                    ? d.source
                                                    : '',
                                                ],
                                                { type: 'text/markdown' },
                                              ),
                                            );
                                            const link = document.createElement('a');
                                            link.href = href;
                                            link.download = dlName;
                                            link.click();
                                            URL.revokeObjectURL(href);
                                          })
                                          .catch(() => {
                                            notify({
                                              error: new Error('Failed to download file.'),
                                              fallback: 'Failed to download file.',
                                            });
                                          });
                                      else {
                                        const a = document.createElement('a');
                                        a.href = docsPath(s.path);
                                        let dlName = s.name;
                                        const extMatch = s.path
                                          .split('?')[0]
                                          ?.match(HygieneRegex.REGEX_A_Z0_9_I_REGEX());
                                        if (
                                          extMatch &&
                                          !dlName.toLowerCase().endsWith(extMatch[0].toLowerCase())
                                        )
                                          dlName = `${dlName}${extMatch[0]}`;
                                        a.download = dlName;
                                        a.target = '_blank';
                                        document.body.appendChild(a);
                                        a.click();
                                        document.body.removeChild(a);
                                      }
                                    },
                                  },
                                  {
                                    icon: <Edit />,
                                    label: 'Rename',
                                    onSelect: () => {
                                      sisterActions.renameSister(s);
                                    },
                                  },
                                  ...(s.isMd
                                    ? [
                                        {
                                          icon: <MagicWand />,
                                          label: 'Synthesize Content',
                                          onSelect: () => {
                                            sisterActions.synthesizeSister(s);
                                          },
                                        },
                                        {
                                          icon: <Copy />,
                                          label: 'Duplicate',
                                          onSelect: () => sisterActions.duplicateSister(s),
                                        },
                                      ]
                                    : []),
                                  {
                                    separator: true,
                                    destructive: true,
                                    icon: <TrashCan />,
                                    label: 'Delete',
                                    onSelect: () => sisterActions.deleteSister(s),
                                  },
                                ],
                              })),
                              {
                                separator: sis.length > 0,
                                icon: <Add />,
                                label: 'New',
                                onSelect: () => fileRef.current?.click(),
                              },
                            ],
                    },
                    {
                      disabled: disabled,
                      icon: <Copy />,
                      label: 'Duplicate leaf',
                      subActions: [
                        {
                          icon: <AttchsLinkIcon />,
                          label: 'By reference (Point to same leaf)',
                          onSelect: () => {
                            pageActions.duplicate('reference');
                          },
                        },
                        {
                          icon: <Copy />,
                          label: 'By content (Duplicate leaf)',
                          onSelect: () => {
                            pageActions.duplicate('content');
                          },
                        },
                      ],
                    },
                    {
                      icon: <ArrowUpRight />,
                      label: 'Make asset',
                      disabled:
                        disabled ||
                        !(permission === 'write' && !node.asset && !isSimulated && !!path),
                      onSelect: () => {
                        ctx.setAssetTarget({
                          path,
                          title: cTitle(toNodeLabel(node.title || node.origName)) || bName(path),
                        });
                      },
                    },
                    {
                      icon: <Download />,
                      label: 'Download leaf',
                      disabled: disabled,
                      onSelect: () => {
                        ctx.setExportTarget({
                          paths: [path],
                          rootDir: path,
                          filename: sanitizeName(node.title || bName(path)),
                          title: cTitle(toNodeLabel(node.title || node.origName)) || 'Document',
                        });
                      },
                    },
                    {
                      destructive: true,
                      disabled: disabled,
                      icon: <TrashCan />,
                      label: 'Delete leaf',
                      onSelect: () => {
                        ctx.setDelTarget({
                          kind: 'leaf',
                          path: node.path!,
                          bPath,
                          active: a,
                          title: node.title || node.path!,
                        });
                      },
                    },
                  ]}
                />
              )}
            </CtxMenuContent>
          </CtxMenu>
        ) : (
          <Link active={a} node={node} mode={mode} />
        )}
      </SidebarMenuItem>
    );
  },

  /**
   * Renders a branch and its recursive children while sharing the current tree interaction state.
   *
   * @param bPath Canonical path of the parent branch.
   * @param n Branch or leaf represented by this entry.
   * @param ctx Shared selection, permission, drag, and mutation state for the tree.
   * @param sibs Sibling entries when the parent already has them available.
   *
   * @return {React.JSX.Element} The rendered SidebarGroup bounding nested leaves and child trees.
   */
  Tree({
    bPath,
    node: n,
    ctx,
    siblings: sibs,
  }: {
    bPath: string;
    node: Tree;
    siblings?: Tree[];
    ctx: {
      creating: boolean;
      transitioning: boolean;
      drag: DragState | null;
      dState: ReorderDropState | null;
      mode: Mode;
      mvBranch: (input: {
        fPath: string;
        pPath: string;
        tpath: string;
        tPosition?: 'after' | 'before';
        tTarget?: string;
      }) => Promise<void>;
      uploadAsLeaf: (
        files: FileList | File[] | null,
        tgtPath: string,
        pos: 'before' | 'after',
        tgtType: 'file' | 'folder',
      ) => Promise<void>;
      mvLeaf: (input: {
        path: string;
        tTarget?: string;
        tpath: string;
        tPosition?: 'after' | 'before';
      }) => Promise<void>;
      pathname: string;
      dimText: boolean;
      refreshTree: () => Promise<void>;
      shellPermission: 'read' | 'write';
      openCreate: (fPath: string, parentId: string) => void;
      addGroup: (fPath: string, sectionId: string) => void;
      setDrag: (drag: DragState | null) => void;
      setDState: (state: ReorderDropState | null) => void;
      setHovered: (val: string | null) => void;
      hovered: string | null;
      setInputDlg: (
        dlg: {
          open: boolean;
          title: string;
          description?: string;
          label: string;
          value: string;
          onSave: (val: string) => void;
          onCancel?: () => void;
        } | null,
      ) => void;
      setTree: React.Dispatch<React.SetStateAction<Tree[]>>;
      getTree: () => Tree[];
      findActiveLeaf: (nodes: Tree[], tgtUrl: string) => Leaf | null;
      setCPathname: React.Dispatch<React.SetStateAction<string>>;
      selectedLeaves: string[];
      handleSelect: (path: string, isCmd: boolean, isShift: boolean) => void;
      clearSelection: () => void;
      mergeLeaves: (paths: string[]) => void;
      setDelTarget: React.Dispatch<
        React.SetStateAction<{
          kind: 'section' | 'branch' | 'leaf';
          path: string;
          bPath?: string;
          slugPath?: string;
          active?: boolean;
          title: string;
          origNode?: Tree;
        } | null>
      >;
      setExportTarget: React.Dispatch<
        React.SetStateAction<{
          paths: string[];
          rootDir: string;
          filename: string;
          title: string;
          nodeIds?: string[];
        } | null>
      >;
      setManageAttTgt: React.Dispatch<
        React.SetStateAction<{
          path: string;
          title: string;
          scope: 'section' | 'group' | 'leaf';
          node: Tree;
        } | null>
      >;
      setAssetTarget: React.Dispatch<
        React.SetStateAction<{
          path: string;
          title: string;
        } | null>
      >;
    };
  }): React.JSX.Element {
    // TREE NODE STATE
    const { creating, drag, dState, pathname, shellPermission, setDState, setHovered, hovered } =
      ctx;
    const nodeUrl = 'url' in n ? n.url : '';
    const permission = shellPermission === 'write' ? 'write' : n.permission;
    const fPath = [bPath, n.type === 'branch' ? n.origName : ''].filter(Boolean).join('/');
    const slugPath = 'url' in n && n.url ? n.url.replace(HygieneRegex.REGEX_DOCS_REGEX(), '') : '';
    const [renaming, setRenaming] = useState(false);
    const [contexting, setContexting] = useState(false);
    const drop = n.type === 'branch' ? `branch:${fPath}` : `leaf:${n.path ?? ''}`;
    const disabled = creating || renaming;

    // TREE NODE HANDLERS
    const treeActions = {
      renameNode: (): void => {
        if (renaming || n.type !== 'branch') return;
        const currName = n.origName;
        const currTitle = cTitle(toNodeLabel(n.title || currName)) || currName;
        setRenaming(true);
        ctx.setInputDlg({
          open: true,
          title: 'Rename Branch',
          label: 'Branch name',
          value: currTitle,
          onCancel: () => {
            setRenaming(false);
          },
          onSave: async (nName) => {
            if (!nName || nName === currTitle) {
              ctx.setInputDlg(null);
              setRenaming(false);
              return;
            }
            // optimistic UI mutation bypasses global loading sweep
            ctx.setTree((c) => {
              const updatedTree = [...c];
              const titleFrames: {
                nodes: Tree[];
                index: number;
              }[] = [{ nodes: updatedTree, index: 0 }];
              while (titleFrames.length) {
                const frame = titleFrames[titleFrames.length - 1];
                if (!frame) break;
                if (frame.index >= frame.nodes.length) {
                  titleFrames.pop();
                  continue;
                }
                const idx = frame.index;
                const curr = frame.nodes[idx];
                frame.index += 1;
                if (!curr) continue;
                if (curr.type !== 'branch') continue;
                if (curr.origName === n.origName) {
                  frame.nodes[idx] = { ...curr, title: nName };
                  continue;
                }
                if (curr.children) {
                  const children = [...curr.children];
                  frame.nodes[idx] = { ...curr, children };
                  titleFrames.push({ nodes: children, index: 0 });
                }
              }
              return updatedTree;
            });
            ctx.setInputDlg(null);
            try {
              const { error: err } = await actions.write.doc.editor({
                path: n.origName,
                title: nName,
              });
              if (err) throw err;
              toast.success('Branch renamed successfully.');
            } catch (err) {
              console.error('[renameNode] Error renaming branch:', err);
              toast.error('Failed to rename branch. The document has not been changed.');
              void ctx.refreshTree();
            } finally {
              setRenaming(false);
            }
          },
        });
      },
      /*
       * Shows a drop target when the pointer carries supported files or a movable Docs node.
       */
      handleDragOver: (e: React.DragEvent<HTMLElement>): void => {
        if (permission !== 'write') return;
        if (!drag && e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          if (dState?.key !== drop || dState.position !== pos)
            setDState({ key: drop, position: pos });
          return;
        }
        if (!drag) return;
        if (n.type === 'leaf' && drag.kind !== 'leaf') return;
        if (n.type === 'branch' && drag.kind === 'branch' && drag.pPath !== bPath) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        if (dState?.key !== drop || dState.position !== pos)
          setDState({ key: drop, position: pos });
      },
      /*
       * Clears the drop target after the pointer leaves the branch and its descendants.
       */
      handleDragLeave: (e: React.DragEvent<HTMLElement>): void => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        if (dState?.key === drop) setDState(null);
      },
    };

    // TREE NODE VIEW
    // leaf
    if (n.type === 'leaf')
      return (
        <ErrBoundary name="Tree">
          <TREE_COMPS.Leaf
            active={pathname !== '' && pathname === nodeUrl}
            bPath={bPath}
            node={n}
            ctx={ctx}
            {...(sibs === undefined ? {} : { siblings: sibs })}
          />
        </ErrBoundary>
      );
    // branch
    const label = (
      <SidebarGroupLabel asChild className="p-0">
        <div
          data-docs-drop={drop}
          className={cn(
            'flex w-full items-center gap-1 rounded-md px-2 py-1 text-left text-primary-11',
            dState?.key === drop && dState.position === 'before' && REORDER.before,
            dState?.key === drop && dState.position === 'after' && REORDER.after,
            contexting && UI.open,
            renaming && 'ring-1 ring-ring',
          )}
          onMouseEnter={() => {
            setHovered(drop);
          }}
          onMouseLeave={() => {
            if (hovered === drop) setHovered(null);
          }}
          onDragOver={treeActions.handleDragOver}
          onDragLeave={treeActions.handleDragLeave}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer.files?.length && !drag) {
              if (dState?.key === drop) {
                ctx.setDState(null);
                void ctx.uploadAsLeaf(
                  e.dataTransfer.files,
                  slugPath,
                  dState.position === 'inside' ? 'after' : dState.position,
                  'folder',
                );
              }
              return;
            }
            const dPath = e.dataTransfer.getData('application/docs-path');
            const dParent = e.dataTransfer.getData('application/docs-parent');
            const move =
              drag ??
              (e.dataTransfer.getData('application/docs-kind') === 'leaf' && dPath
                ? { kind: 'leaf' as const, path: dPath }
                : dPath && dParent
                  ? { fPath: dPath, kind: 'branch' as const, pPath: dParent }
                  : null);
            if (!move) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const tPos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
            if (move.kind === 'leaf')
              void ctx.mvLeaf({
                path: move.path,
                tPosition: tPos,
                tTarget: fPath,
                tpath: bPath,
              });
            else
              void ctx.mvBranch({
                fPath: move.fPath,
                pPath: move.pPath,
                tpath: bPath,
                tPosition: tPos,
                tTarget: fPath,
              });
            ctx.setDrag(null);
          }}
        >
          <span className="min-w-0 flex-1 truncate">
            <span className={cn(ctx.dimText && 'opacity-50')}>
              {cTitle(toNodeLabel(n.title || n.origName))}
            </span>
          </span>
          {permission === 'write' && !n.simulated && (
            <DragHandle
              disabled={disabled}
              isVisible={hovered === drop}
              onDragStart={(e) => {
                ctx.setDrag({ fPath, kind: 'branch', pPath: bPath });
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('application/docs-kind', 'branch');
                e.dataTransfer.setData('application/docs-path', fPath);
                e.dataTransfer.setData('application/docs-parent', bPath);
                e.dataTransfer.setData('text/plain', fPath);
              }}
              onDragEnd={() => {
                ctx.setDrag(null);
              }}
            />
          )}
        </div>
      </SidebarGroupLabel>
    );
    return (
      <ErrBoundary name="Tree">
        <SidebarGroup className={cn('p-0', !bPath.includes('/') && 'mt-4 first:mt-0')}>
          {/* SECTIONS */}
          {permission === 'write' && !n.simulated ? (
            <CtxMenu onOpenChange={setContexting}>
              <CtxMenuTrigger asChild>{label}</CtxMenuTrigger>
              <CtxMenuContent>
                <Menu
                  actions={[
                    {
                      disabled,
                      icon: <AttchsLinkIcon />,
                      label: 'Copy link',
                      onSelect: () => {
                        void navigator.clipboard.writeText(`${window.location.origin}${nodeUrl}`);
                        toast.success('Link copied');
                      },
                    },
                    {
                      disabled,
                      icon: <Add />,
                      label: 'Add leaf',
                      onSelect: () => {
                        ctx.openCreate(fPath, n.origName);
                      },
                    },
                    {
                      disabled,
                      icon: <Box />,
                      label: 'Manage attachments',
                      onSelect: () => {
                        ctx.setManageAttTgt({
                          path: slugPath,
                          title: n.title || slugPath,
                          scope: 'group',
                          node: n,
                        });
                      },
                    },
                    {
                      disabled,
                      icon: <Download />,
                      label: 'Download branch',
                      onSelect: () => {
                        ctx.setExportTarget({
                          paths: toPaths(n.children),
                          rootDir: slugPath,
                          // prettier-ignore
                          filename: sanitizeName(cTitle(toNodeLabel(n.title || n.origName)) || n.origName),
                          title: `${cTitle(toNodeLabel(n.title || n.origName))} docs`,
                          nodeIds: extractAllNodeIds([n]),
                        });
                      },
                    },
                    {
                      disabled,
                      icon: <Edit />,
                      label: 'Rename branch',
                      onSelect: treeActions.renameNode,
                    },
                    {
                      separator: true,
                      destructive: true,
                      disabled,
                      icon: <TrashCan />,
                      label: 'Delete branch',
                      onSelect: () => {
                        ctx.setDelTarget({
                          kind: 'branch',
                          path: fPath,
                          bPath,
                          slugPath,
                          title: n.title || slugPath,
                        });
                      },
                    },
                  ]}
                />
              </CtxMenuContent>
            </CtxMenu>
          ) : (
            label
          )}

          {/* GROUPS */}
          <SidebarGroupContent>
            <SidebarMenu>
              {n.type === 'branch' &&
                n.children?.map((c) => (
                  <TREE_COMPS.Tree
                    key={getStableKey(c)}
                    bPath={fPath}
                    node={c}
                    ctx={ctx}
                    siblings={n.children}
                  />
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </ErrBoundary>
    );
  },
};
export const TreeComponent = TREE_COMPS.Tree;
