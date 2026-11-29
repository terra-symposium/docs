/**
 * src/lib/types.ts
 * Shared Docs, host, workspace, block, editor, and flow contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// TYPES
import type {
  ComponentType,
  CSSProperties,
  FocusEventHandler,
  MutableRefObject,
  ReactNode,
  SVGProps,
} from 'react';
import type { Edge as XYFlowEdge, Node as XYFlowNode, ReactFlowProps } from '@xyflow/react';
import type { BlockObjectRenderProps, PortableTextBlock } from '@portabletext/editor';

/*//////////////////////////////////////////////////
SHARED CONTRACTS
//////////////////////////////////////////////////*/

/**
 * Open object shape for serialized content whose fields are host-defined.
 */
type UnknownRecord = Record<string, unknown>;
/**
 * Portable Text block with a typed discriminator and optional nested blocks.
 */
export type PortableBlock<T extends string = string> = T extends string
  ? { _type: T; _key?: string; children?: PortableBlock[]; [key: string]: unknown }
  : never;
/**
 * Permissions the shared workspace exposes for a document or navigation node.
 */
export type DocsPermissionLevel = 'read' | 'write';
/**
 * Visible workspace modes selected by the document toolbar.
 */
export type Mode = 'view' | 'edit' | 'attachments';
/**
 * Intermediate editor transition states used while changing modes or loading local content.
 */
export type Transition = 'idle' | 'local' | 'p' | `to-${Mode}`;
/**
 * Portable table cell that can retain rich blocks or its original Markdown/HTML source.
 */
export type DocTableCell = {
  _key?: string;
  _type?: 'cell';
  content?: DocBody;
  html?: string;
  markdown?: string;
};
/**
 * Common serialized fields accepted by the Docs block renderers.
 */
export type DocBlock = {
  _type: string;
  _key?: string;
  alt?: string;
  children?: PortableBlock[];
  code?: string;
  content?: DocBody | null;
  depth?: number;
  direction?: string;
  edges?: unknown[];
  height?: number | string;
  header?: string;
  inline?: boolean;
  items?: Array<{ content?: DocBody | null; markdown?: string; title?: string }>;
  kind?: string;
  language?: string;
  listItem?: string;
  markdown?: string;
  markDefs?: DocsContentPtMarkDef[];
  nodes?: unknown[];
  nodeSep?: number;
  proximityConnect?: boolean;
  rankSep?: number;
  rows?: Array<{ _key?: string; _type?: 'row'; cells: DocTableCell[] }>;
  source?: string;
  src?: string;
  scope?: string;
  style?: string;
  text?: string;
  title?: string;
  url?: string;
  value?: unknown;
  width?: number | string;
  [key: string]: unknown;
};
/**
 * Ordered block content stored for one Docs document or nested block.
 */
export type DocBody = DocBlock[];
/**
 * Saved document revision with its content snapshot and display metadata.
 */
export type DocVer = {
  _key?: string;
  ver?: string;
  content?: string | DocBody;
  contentJson: string;
  body?: DocBody;
  component?: string;
  description: string;
  title: string;
  savedAt: string;
};
/**
 * Markdown-backed document metadata accepted by the local and hosted workspaces.
 */
export type Md = {
  [key: string]: unknown;
  content?: string | DocVer[] | DocBody | null;
  description?: string;
  component?: string;
  order?: number;
  path?: string;
  pathname?: string;
  src?: string;
  title?: string;
  sources?: string[];
};
/**
 * Result envelope returned by a host action, including a transport or operation error.
 */
export type ActionRes<T = unknown> = { data?: T; error?: unknown };
/**
 * Unsaved editor draft paired with the original source and optional title metadata.
 */
export type Draft = {
  content?: string | DocBody | null;
  description?: string;
  path?: string;
  title?: string;
  source: string;
};
/**
 * Serializable editor selection, including text offsets and optional browser range data.
 */
export type EditorSel = {
  anchorOffset?: number | null | undefined;
  anchorPath?: number[] | null | undefined;
  anchorText?: string | undefined;
  anchorLinear?: number | null | undefined;
  box?: { height: number; left: number; top: number; width: number } | undefined;
  collapsed?: boolean | undefined;
  code?: { from: number; to: number } | null | undefined;
  dom?: Range | null | undefined;
  focusOffset?: number | null | undefined;
  focusPath?: number[] | null | undefined;
  focusText?: string | undefined;
  focusLinear?: number | null | undefined;
  text?: string | undefined;
  visible?: boolean | undefined;
};
/**
 * References to the active editor body, current selection, and toolbar controls.
 */
export type EditorRefs = {
  blob?: Blob | null;
  body?: HTMLElement | null;
  code?: string;
  dirty?: boolean;
  editor?: unknown;
  lastMd?: string;
  load?: { ignoreInitialChange: boolean; pendingContent: string };
  norm?: { force: boolean; replay: boolean; markdown?: string; structural?: boolean };
  previews?: Map<string, unknown>;
  reparse?: string;
  replacements?: Map<string, unknown>;
  route?: { path: string | undefined; pathname: string };
  saved?: string;
  selection?: EditorSel | null;
  toolbar?: ToolbarState | null;
  uploads?: Map<string, unknown>;
  version?: unknown;
  [key: string]: unknown;
};

/**
 * State and callbacks exposed to Docs components while a document editor is mounted.
 */
export type EditorSurface = {
  attachFiles?: (files: File[]) => Promise<void>;
  controls: ToolbarState;
  editor: {
    busy: string | null;
    dirty: boolean;
    draft: Draft;
    loaded: boolean;
    optimistic: boolean;
    version: number;
  };
  insert: (markdown: string, rootEnd?: boolean, selection?: EditorSel | null) => void;
  mode: Mode;
  markBodyInteraction: () => void;
  onBodyChange: (body: DocBody) => void;
  onMdChange: (markdown: string) => void;
  onVisualError: (err: unknown) => void;
  parseError: string | null;
  path: string | undefined;
  pathname: string;
  refs: MutableRefObject<EditorRefs>;
  save: (code?: string) => void | Promise<void>;
  setMode: (mode: Mode) => Promise<void>;
  uploadImage?: (file: File) => Promise<string>;
};
/**
 * State and callbacks consumed by the shared edit toolbar.
 */
export type ToolbarState = {
  applySearchText: (value: string) => void;
  busy: string | null;
  dirty: boolean;
  discard?: (() => void | Promise<void>) | undefined;
  insert: (md: string, rootEnd?: boolean, selection?: EditorSel | null) => void;
  optimistic?: boolean | undefined;
  path?: string | undefined;
  permission?: DocsPermissionLevel | undefined;
  prettier?: (() => void) | undefined;
  readSearchText: () => Promise<string>;
  save?: (() => void | Promise<void>) | undefined;
  setMode: (mode: Mode) => Promise<void>;
  toggleList?: ((kind: string) => void) | undefined;
};
/**
 * Permissioned terminal node in the Docs navigation tree.
 */
export type Leaf = {
  type: 'leaf';
  origName: string;
  path?: string;
  url: string;
  permission: DocsPermissionLevel;
  title?: string;
  description?: string;
  contributors?: string[];
  content?: unknown;
  source?: string;
  [key: string]: unknown;
};
/**
 * Permissioned navigation group containing descendant leaves or branches.
 */
export type Branch = {
  type: 'branch';
  origName: string;
  children: Tree[];
  permission: DocsPermissionLevel;
  title?: string;
  url?: string;
  firstLeafUrl?: string;
  hue?: number;
  [key: string]: unknown;
};
/**
 * Navigation tree node accepted by the original Docs workspace.
 */
export type Tree = Leaf | Branch;
/**
 * Attachment categories understood by the document export controls.
 */
export type AttchType =
  'image' | 'pdf' | 'youtube' | 'tsdocs' | 'website' | 'file' | 'doc' | 'document' | 'other';
/**
 * Related document or asset entry shown alongside a leaf in the attachment view.
 */
export type Sister = {
  content?: unknown;
  id?: string;
  path: string;
  name: string;
  isMd: boolean;
  title?: string;
  type?: string;
  sourceUrl?: string;
  source?: string;
  unavailable?: boolean;
};
/**
 * One action or submenu entry in a Docs navigation context menu.
 */
export type DocsTreeMenuAction = {
  destructive?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  label: string;
  onSelect?: () => void;
  separator?: boolean;
  subActions?: DocsTreeMenuAction[];
};
/**
 * Export format, content filters, and merge policy selected by the user.
 */
export type DocsExportOpts = {
  flatten: boolean;
  format: 'raw' | 'pdf';
  filters: {
    pages: boolean;
    pdfs: boolean;
    images: boolean;
    youtube: boolean;
    tsdocs: boolean;
    other: boolean;
  };
  merges: { pages: boolean; pdfs: boolean; images: boolean; youtube: boolean; tsdocs: boolean };
};
/**
 * Active export selection; null means the export dialog has no target.
 */
export type ExportTgt = {
  paths: string[];
  rootDir: string;
  filename: string;
  title: string;
  nodeIds?: string[];
} | null;
/**
 * Pending deletion target retained while the confirmation dialog is open.
 */
export type DelTgt = {
  kind: 'section' | 'branch' | 'leaf';
  path: string;
  bPath?: string;
  slugPath?: string;
  active?: boolean;
  title: string;
  origNode?: Tree;
} | null;
/**
 * Controlled prompt dialog state and the callbacks that commit or cancel its value.
 */
export type PromptState = {
  open: boolean;
  title: string;
  description?: string | undefined;
  label: string;
  value: string;
  onSave: (val: string) => void;
  onCancel?: () => void;
} | null;
/**
 * One command shown in a block type or insert menu.
 */
export type BlockOpt = {
  group: 'type' | 'insert';
  icon: ComponentType<SVGProps<SVGSVGElement>> | ReactNode;
  label: string;
  value: string;
  onSelect: () => void;
};
/**
 * Custom block component entry with optional labels for the editor menu.
 */
export type RepoComponentWithLabel = {
  name: string;
  path?: string;
  label?: string;
  component?: ComponentType<UnknownRecord>;
  clipboardValue?: string;
  displayLabel?: string;
  [key: string]: unknown;
};
/**
 * Nested menu index for custom components grouped by repository folder.
 */
export type MenuTree = { components: RepoComponentWithLabel[]; folders: Record<string, MenuTree> };
/**
 * Current drag payload for either a leaf node or a branch node.
 */
export type DragState =
  | { active: boolean; path: string; kind: 'leaf' }
  | { fPath: string; kind: 'branch'; pPath: string };
/**
 * Destination item and insertion position selected during a tree reorder.
 */
export type ReorderDropState = { key: string; position: 'after' | 'before' | 'inside' };
/**
 * DOM element decorated with the action data for one rendered document block.
 */
export type BlockTgt = HTMLElement & { __blockActions?: UnknownRecord[] };
/**
 * Parsed TypeScript documentation page passed to the graph and page renderers.
 */
export type TsDocsItem = { slug: string; title: string; body: DocBody };
/**
 * Rendering and interaction metadata attached to a graph node.
 */
export type NodeData = Record<string, unknown> & {
  attributes?: Array<{ name: string; type?: string; value?: string }>;
  compact?: boolean;
  customPosition?: { x?: number; y?: number };
  editable?: boolean;
  groupId?: string;
  href?: string;
  id?: string;
  isDragTarget?: boolean;
  onClick?: () => void;
  onResizeEnd?: (id: string, size: FlowResizeParams) => void;
  requiredHandles?: { sources?: Pos[]; targets?: Pos[]; tgts?: Pos[] };
  title?: string;
};
/**
 * Supported node variants used by the Docs graph controls.
 */
export type FlowNodeType =
  'data' | 'decision' | 'erd' | 'group' | 'note' | 'origin' | 'process' | 'terminal' | 'terminator';
/**
 * React Flow node shape used by the shared Docs diagram canvas.
 */
export type FlowNode = Omit<XYFlowNode<NodeData, FlowNodeType | undefined>, 'type'> & {
  type?: FlowNodeType;
};
/**
 * React Flow edge shape with a serializable, host-defined data record.
 */
export type Edge = XYFlowEdge<Record<string, unknown>, string | undefined>;
/**
 * Valid sides for graph node connection handles.
 */
export type Pos = 'top' | 'right' | 'bottom' | 'left';
/**
 * Coordinates and dimensions calculated by the Dagre graph layout.
 */
export type DagreNode = { x?: number; y?: number; width?: number; height?: number };
/**
 * Flow node shape accepted by layout helpers before React Flow normalization.
 */
export type FlowNodeLike = {
  id: string;
  position?: { x: number; y: number };
  type?: string;
  data?: NodeData;
  style?: CSSProperties;
  measured?: { width?: number; height?: number };
  width?: number;
  height?: number;
  parentId?: string;
  [key: string]: unknown;
};
// hygiene-ignore single-use -- This exported size shape is part of the flow module type contract.
/**
 * Width and height produced by measuring a resizable graph group.
 */
export type FlowSize = { w: number; h: number };
/**
 * Dimensions reported by React Flow after resizing a group or note node.
 */
export type FlowResizeParams = { x: number; y: number; width: number; height: number };
/**
 * Diagram input options accepted by the Docs graph block renderer.
 */
export type NodesProps = Omit<
  ReactFlowProps<FlowNode, Edge>,
  'nodes' | 'edges' | 'onNodeClick' | 'onFocus' | 'onBlur'
> & {
  allowedTypes?: FlowNodeType[];
  arcControls?: boolean;
  clipboardKey?: string;
  direction?: 'TB' | 'LR';
  disabled?: boolean;
  editable?: boolean;
  edges?: Edge[];
  height?: number;
  interactive?: boolean;
  lockedTypes?: FlowNodeType[];
  nodes?: FlowNode[];
  nodeLabels?: Record<string, string>;
  nodeSep?: number;
  onAddContent?: (position: { x: number; y: number }) => void;
  onCommit?: (graph: { nodes: FlowNode[]; edges: Edge[] }) => void;
  onNodeClick?: (node: FlowNode) => void;
  onFocus?: FocusEventHandler<HTMLDivElement>;
  onBlur?: FocusEventHandler<HTMLDivElement>;
  tabIndex?: number;
  onReady?: () => void;
  onResizeEnd?: (id: string, size: FlowResizeParams) => void;
  proximityConnect?: boolean;
  rankSep?: number;
  readyWhenEmpty?: boolean;
  showBg?: boolean;
  showCtrls?: boolean;
};
/**
 * Node metadata for a resizable or droppable diagram group.
 */
export type GroupNodeData = NodeData & {
  isDragTarget?: boolean;
  onResizeEnd?: (id: string, size: FlowResizeParams) => void;
};
/**
 * Parsed power-source graph with source, terminal, and referenced-content nodes.
 */
export type PowerSrcGraph = {
  nodes: Array<
    | { type: 'origin' | 'terminal'; position?: { row?: number }; [key: string]: unknown }
    | {
        type: 'content';
        question?: { _ref?: string };
        position?: { row?: number };
        [key: string]: unknown;
      }
  >;
  [key: string]: unknown;
};
/**
 * Portable Text mark definition retained in a Docs rich-text block.
 */
export type DocsContentPtMarkDef = {
  _key?: string;
  _type?: string;
  href?: string;
  [key: string]: unknown;
};
/**
 * Input descriptor used to build a Docs block configuration form.
 */
export type Field = {
  key: string;
  kind: string;
  label: string;
  placeholder?: string;
  textarea?: boolean;
  tooltip: string;
};
/**
 * Host-provided toolbar state kept as an open adapter for legacy integrations.
 */
export type EditorToolbarAdapter = {
  format?: (kind: string) => void;
  insert?: ToolbarState['insert'];
  ready?: boolean;
  redo?: () => void;
  redoable?: boolean;
  setBlockType?: (type: string) => void;
  toggleList?: (kind: string) => void;
  undo?: () => void;
  undoable?: boolean;
};
/**
 * Host-specific block inserted from the Docs toolbar.
 */
export type ToolbarBlock = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  insert: () => string;
  label: string;
  type: string;
};
/**
 * Portable Text block sequence accepted for a Docs document body.
 */
export type Content = PortableBlock[];
/**
 * Problem document record used by the shared problem-content renderer.
 */
export type Problem = { _id?: string; title?: string; [key: string]: unknown };
/**
 * Docs block content narrowed to the configured block schema names.
 */
export type DocsContent = {
  [T in keyof typeof import('./runtime/schema.js').DOCS_BLOCK_SCHEMAS]: DocBlock & { _type: T };
}[keyof typeof import('./runtime/schema.js').DOCS_BLOCK_SCHEMAS][];
/**
 * Portable blocks nested inside another Docs component.
 */
export type DocsNestedContent = PortableBlock[];
/**
 * Blocks supported by the shared problem-content renderer.
 */
export type ProblemContent = PortableBlock<
  (typeof import('./runtime/schema.js').PROBLEM_BLOCK_TYPES)[number]
>[];
/**
 * Arc graph assembled from positioned nodes and source/target connections.
 */
export type ArcGraph = {
  nodes: FlowNodeLike[];
  edges: { source: string; target: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

/**
 * The portable tree-node shape used by the original Docs workspace.
 */
export type DocsHostTreeNode = {
  type: 'branch' | 'leaf';
  origName: string;
  title?: string;
  /**
   * Explicit accent for this node; descendants inherit the nearest defined hue.
   */
  hue?: number | null;
  url?: string;
  path?: string;
  permission?: 'read' | 'write';
  children?: DocsHostTreeNode[];
  [key: string]: unknown;
};
/**
 * A portable document value handed to the workspace by its storage adapter.
 */
export type DocsHostDocument = {
  id?: string;
  path?: string;
  pathname?: string;
  title: string;
  description?: string;
  content?: unknown[] | string;
  source?: string;
  contributors?: string[];
  updatedAt?: string;
  [key: string]: unknown;
};
/**
 * The subset of the signed-in account the shared navigation can display.
 */
export type DocsHostUser = {
  id?: string;
  name?: string;
  email?: string;
  image?: string;
  [key: string]: unknown;
};
/**
 * Portable attachment metadata. The host resolves and authorizes its URL.
 */
export type DocsHostAttachment = {
  id?: string;
  name: string;
  path: string;
  type?: string;
  size?: number;
  [key: string]: unknown;
};
/**
 * Capability flags control which mutating controls the shared UI displays.
 */
export type DocsHostCapabilities = {
  read?: boolean;
  write?: boolean;
  /**
   * Permit sidebar mutations separately from editing the current document.
   */
  navigationWrite?: boolean;
  reorder?: boolean;
  attachments?: boolean;
  export?: boolean;
  history?: boolean;
  publish?: boolean;
};
/**
 * Legacy host operation names grouped by the read/write permission they require.
 */
export type DocsActionOperation =
  | `read.${'asset' | 'doc' | 'external' | 'source' | 'util'}.${string}`
  | `read.${'tsdocs'}`
  | `write.${'asset' | 'attachment' | 'doc'}.${string}`;
/**
 * Result envelope returned by a legacy host operation.
 */
export type DocsActionResult<T = unknown> = { data?: T; error?: unknown };
/**
 * Route match produced by resolving a browser pathname against the host tree.
 */
export type DocsResolvedRoute =
  | {
      treeId: string;
      branchId?: string;
      leafId?: string;
      targetId: string;
      pathname: string;
    }
  | {
      /**
       * Legacy top-level navigation ID. @deprecated Use treeId.
       */
      sectionId: string;
      /**
       * Legacy branch ID. @deprecated Use branchId.
       */
      groupId?: string;
      leafId?: string;
      targetId: string;
      pathname: string;
    };
/**
 * Type contract for the stable host operations used by the shared UI.
 */
export type DocsHostOperationContracts = {
  'read.doc.list': {
    input: { type: 'nav'; pathname: string; full?: boolean };
    output: DocsHostTreeNode[];
  };
  'read.doc.get': { input: { id?: string; pathname?: string }; output: DocsHostDocument | null };
  'read.doc.attachments': {
    input: { path: string } | { paths: string[] };
    output: DocsHostAttachment[] | Record<string, DocsHostAttachment[]>;
  };
  'write.doc.save': {
    input: {
      path: string;
      title: string;
      description?: string;
      content?: unknown[];
      source?: string;
    };
    output: DocsHostDocument;
  };
  'write.doc.reorder': {
    input: { path: string; parent: string; order: number; type?: 'leaf' | 'branch' };
    output: DocsHostTreeNode[] | null;
  };
  'write.doc.retargetSources': {
    input: { sourceIds: string[]; targetId: string };
    output: boolean;
  };
  'write.doc.rm': {
    input: { path: string; type: 'doc' | 'folder'; assets?: boolean };
    output: null;
  };
};
/**
 * Host boundary for storage, authorization, URLs, and mutations.
 */
export type DocsHostAdapter = {
  capabilities: DocsHostCapabilities;
  /**
   * Whether this host must load each document as its own browser page.
   */
  navigationMode?: 'client' | 'document';
  /**
   * Legacy action bridge for host-specific operations outside the stable contract.
   *
   * @param op Permission-scoped operation name understood by the host.
   * @param input Operation-specific payload; omitted when the operation takes no data.
   *
   * @return Host result containing operation data or an error.
   */
  invoke<T = unknown>(op: DocsActionOperation, input?: unknown): Promise<DocsActionResult<T>>;
  /**
   * Load a host-owned draft when an editor enters Edit mode.
   */
  loadDraft?: (path: string) => Promise<DocsHostDocument | null>;
  /**
   * Publish the current saved draft from the shared toolbar when supported by the host.
   */
  publishDraft?: (path: string) => Promise<void>;
  assetUrl?: (assetId: string, width?: number) => string | undefined;
  resolveRoute?: (pathname: string) => DocsResolvedRoute;
  buildRoute?: (treeId: string, branchId?: string, leafId?: string) => string;
  /**
   * Base path for a host's Docs application (`/docs` for Terra, `/` for local instances).
   */
  rootPath?: string;
  /**
   * Resolve a repository or content path into a browser route.
   */
  routePath?: (path: string) => string;
  /**
   * Route back to the host's Docs root from its brand link.
   */
  homePath?: string;
  isDevelopmentOrigin?: (origin: string) => boolean;
  /**
   * Label used in the shared sidebar and document title.
   */
  siteTitle?: string;
  /**
   * Supporting text shown beneath the site title in the shared sidebar.
   */
  siteDescription?: string;
  /**
   * Optional shared hue for hosts whose Docs surface needs its own palette.
   */
  hue?: number | null;
};
/**
 * A host-specific rich block renderer. Generic blocks live in @terra-symposium/docs.
 *
 * @docsId custom-blocks
 * @docsUseWhen Add a page-specific React component or host-registered rich block when built-in Docs blocks do not express the needed view.
 * @docsConstraint Use `.mdx` only when a leaf imports a React component.
 * @docsConstraint Page-local and host-wide components are separate extension paths.
 * @docsConstraint Register custom blocks with a stable name and renderer.
 * @docsConstraint Keep the existing Docs shell.
 * @docsDo Keep a page component beside its owning `.mdx` leaf.
 * @docsDo Import the component beside its explanation.
 * @docsDo Register reusable blocks through `DocsWorkspace.customBlocks`.
 * @docsDont Do not add CSS when shared variants fit.
 * @docsDont Do not turn generated APIs into signature cards.
 * @docsTip Prefer shared UI components when they fit.
 * @docsTip Preview the route and check for browser errors.
 * @docsRenderKind custom
 * @docsSyntax
 * import StatusPanel from './_components';
 *
 * <StatusPanel status="ready" />
 * @docsRenderedExample
 * Release build passed. The component presents a short status at the point where readers need it.
 * @docsInsertionStep Choose page-local or host-wide scope.
 * @docsInsertionStep For one leaf, create and import a sibling TSX component.
 * @docsInsertionStep For reuse, register a stable name and renderer.
 * @docsInsertionStep Preview the route in the Docs shell.
 */
export type DocsCustomBlock = {
  name: string;
  label?: string;
  component?: ComponentType<Record<string, unknown>>;
  render?: (props: Record<string, unknown>) => ReactNode;
  path?: string;
  clipboardValue?: string;
  exportValue?: string;
  [key: string]: unknown;
};
/**
 * Root inputs required to mount the original Docs workspace.
 */
export type DocsWorkspaceProps = {
  host: DocsHostAdapter;
  tree: DocsHostTreeNode[];
  pathname: string;
  permission: 'read' | 'write';
  path?: string;
  title: string;
  description?: string;
  contributors?: string[];
  updatedAt?: string;
  userData?: DocsHostUser | null;
  source?: string;
  content?: unknown;
  /** Optional authored quiz loaded from the current leaf's sibling `quiz.json`. */
  authoredQuiz?: DocsAuthoredQuizDocument;
  /**
   * Optional static React content slot rendered inside the canonical View surface.
   */
  renderContent?: ReactNode;
  /**
   * Static site pages are already rendered and do not need editor transition guards.
   */
  staticContent?: boolean;
  /**
   * Optional host-owned React content rendered before the document body in View mode.
   */
  beforeContent?: ReactNode;
  /**
   * Optional host-owned React content appended after the canonical View surface.
   */
  afterContent?: ReactNode;
  standalone?: boolean;
  full?: boolean;
  mode?: 'view' | 'edit' | 'attachments';
  /**
   * Disable selected shared rich blocks while keeping their stored source intact.
   */
  blocks?: DocsBlockOpts;
  customBlocks?: DocsCustomBlock[];
  /**
   * Optional ephemeral quiz flow. Hosts own the server-side generation endpoint and credentials.
   */
  quiz?: DocsQuizConfig;
};

/**
 * A downloadable or linked resource shown with a Docs leaf.
 */
export type DocsAttachment = { title: string; href: string; type?: string; size?: number };

/**
 * A document and its metadata within a static Docs branch.
 */
export type DocsLeaf = {
  id?: string;
  path?: string;
  title: string;
  href: string;
  description?: string;
  updatedAt?: string;
  attachments?: DocsAttachment[];
  hue?: number | null;
};

/**
 * A set of sibling leaves that share one title and optional accent color.
 */
export type DocsBranch = {
  title: string;
  id?: string;
  path?: string;
  hue?: number | null;
  leaves: DocsLeaf[];
};

/**
 * Top-level navigation tree containing titled branches of leaves.
 */
export type DocsTree = {
  title: string;
  id?: string;
  path?: string;
  hue?: number | null;
  branches: DocsBranch[];
};

/**
 * Legacy name for a navigation branch, accepted for existing host data. @deprecated Use DocsBranch.
 */
export type DocsGroup = DocsBranch;

/**
 * Legacy name for a navigation tree, accepted for existing host data. @deprecated Use DocsTree with `branches`.
 */
export type DocsSection = Omit<DocsTree, 'branches'> & { groups: DocsGroup[] };

/*//////////////////////////////////////////////////
BLOCK CONTRACTS
//////////////////////////////////////////////////*/

/** Portable Text types accepted by the loader, including legacy groups normalized to Markdown. */
export type DocsBlockType = (typeof import('./docs/block-types.js').DOCS_BLOCK_TYPES)[number];
/** Structured editor blocks; tabs and accordions are authored only as Markdown syntax. */
export type DocsEditorBlockType = Exclude<DocsBlockType, 'accordion' | 'tabs'>;
/** Per-block switches controlling which optional renderers an embedding host enables. */
export type DocsBlockOpts = Partial<Record<DocsBlockType | 'inlineMath', boolean>> & {
  /** TSDoc-generated reference entries used by the Blocks authoring page. */
  blockGuidanceEntries?: Record<string, unknown>;
};
/** Legacy public name for the block capability configuration. */
export type DocsBlockOptions = DocsBlockOpts;
/** Open record shape used while converting host blocks to and from Portable Text. */
export type RichBlock = { _type: string; _key?: string; markdown?: string; [key: string]: unknown };

/*//////////////////////////////////////////////////
STATIC NAVIGATION CONTRACTS
//////////////////////////////////////////////////*/

/** One entry in the Docs sidebar tree. Trees and branches may nest children; leaves may supply a destination. */
export type DocsNavNode = {
  id?: string;
  path?: string;
  title: string;
  href?: string;
  description?: string;
  updatedAt?: string;
  attachments?: DocsAttachment[];
  hue?: number | null;
  children?: DocsNavNode[];
};

/*//////////////////////////////////////////////////
COMPONENT API CONTRACTS
//////////////////////////////////////////////////*/

/** Portable Text blocks supplied and retained by the host application. */
export type DocsValue = PortableTextBlock[];
/** Selects editing or read-only rendering. */
export type DocsMode = 'edit' | 'view';
/** Controlled content with editing callbacks available only in edit mode. */
export type DocsProps = {
  value: DocsValue;
  className?: string;
  blocks?: DocsBlockOpts;
} & ({ mode: 'edit'; onChange: (value: DocsValue) => void } | { mode: 'view'; onChange?: never });

/** Markdown source and optional block capabilities accepted by the shared React renderer. */
export type DocsMdProps = { markdown: string; options?: DocsBlockOpts | undefined };

/** One source-controlled open-response question in an authored quiz bank. */
export type DocsAuthoredQuizQuestion = { title: string; prompt: string; answer: string };
/** Authored question bank loaded from a leaf's sibling `quiz.json`. */
export type DocsAuthoredQuizDocument = {
  title: string;
  questions: DocsAuthoredQuizQuestion[];
};
/** Question formats supported by the shared quiz runner. */
export type DocsQuizQuestionType = 'multipleChoice' | 'keyword';
/** Source and constraints sent to a host when it generates a page quiz. */
export type DocsQuizGenerationInput = {
  title: string;
  markdown: string;
  count: number;
  types: DocsQuizQuestionType[];
};
/** Validated question data consumed by the Docs quiz review and answer screens. */
export type DocsQuizQuestion =
  | {
      type: 'multipleChoice';
      prompt: string;
      opts: string[];
      answer: string;
      explanation?: string;
      section?: string;
    }
  | {
      type: 'keyword';
      prompt: string;
      answers: string[];
      keywords?: string[];
      explanation?: string;
      section?: string;
    };
/** A generated quiz title and its validated questions. */
export type DocsQuizDocument = { title: string; questions: DocsQuizQuestion[] };
/** Host options for showing quiz controls and requesting generated question data. */
export type DocsQuizConfig = {
  toolbar?: boolean;
  generate?: (input: DocsQuizGenerationInput) => Promise<unknown>;
};
/** A source-authored quiz bank and renderer lifted into the page-level quiz dialog. */
export type DocsPageQuiz = {
  quiz: DocsAuthoredQuizDocument;
  renderMd?: (markdown: string) => ReactNode;
};
/** Props accepted by the shared authored and host-generated Docs quiz block. */
export type DocsQuizBlockProps = {
  data?: unknown;
  renderMd?: (markdown: string) => ReactNode;
};

/** Resolves a Docs block shape for a supported Docs block name. */
export type DocsBlock<
  T extends Extract<
    keyof typeof import('./runtime/schema.js').DOCS_BLOCK_SCHEMAS,
    DocsContent[number]['_type']
  >,
> = Extract<DocsContent[number], { _type: T }>;
/** Props supplied to a read-only renderer for a typed Portable Text block. */
export type PortableTextBlockRendererProps<TBlock> = Pick<
  BlockObjectRenderProps,
  'attributes' | 'children' | 'path' | 'readOnly'
> & { node: TBlock };
/** Props supplied to an editable renderer for a typed Portable Text block. */
export type PortableTextBlockEditorProps<TBlock> = Omit<
  PortableTextBlockRendererProps<TBlock>,
  'readOnly'
>;

/** A local page supplied by a repository or static site build. */
export type DocsLocalPage = {
  id: string;
  path: string;
  pathname: string;
  title: string;
  markdown: string;
  authoredQuiz?: DocsAuthoredQuizDocument;
  description?: string;
  contributors?: string[];
  updatedAt?: string;
  attachments?: DocsHostAttachment[];
};
/** Inputs required to render repository-owned Markdown through the shared Docs workspace. */
export type DocsLocalWorkspaceProps = {
  tree: DocsHostTreeNode[];
  pages: DocsLocalPage[];
  pathname: string;
  title: string;
  description?: string;
  beforeContent?: ReactNode;
  hue?: number | null;
  rootPath?: string;
  homePath?: string;
  afterContent?: ReactNode;
  customBlocks?: DocsCustomBlock[];
  blocks?: DocsBlockOpts;
  quiz?: DocsQuizConfig;
};
