/**
 * src/components/docs/editor.tsx
 * Renders Portable Text content in the shared Docs editor.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import * as selectors from '@portabletext/editor/selectors';
import { createElement, useCallback, useMemo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { defaultDocsBlock } from './blocks/schema.js';
import { enabledDocsBlocks } from '../../lib/docs/block-types.js';
import { defineBlockObject, defineInlineObject, defineSchema, defineTextBlock, useEditor, useEditorSelector } from '@portabletext/editor';
import { docsValToMd as docsValueToMarkdown } from '../../lib/docs/markdown-model.js';
import { cn } from '../../lib/runtime/runtime.js';
import { renderCallout } from './blocks/callout.js';
import { renderCode } from './blocks/code.js';
import { renderImage } from './blocks/image.js';
import { renderMathBlock } from './blocks/math.js';
import { renderTable } from './blocks/table.js';

// COMPONENTS
import * as HygieneRegex from '../../lib/regex.mjs';
import { MathInline } from './blocks/math.js';
import { Add as AddIcon, Link as LinkIcon, TextBold as BoldIcon, TextItalic as ItalicIcon, TextStrikethrough as StrikethroughIcon, TextUnderline as UnderlineIcon } from '@carbon/icons-react';
import { BlockContext } from './context.js';
import {
  Button,
  CodeBlock,
  CodeBlockContent,
  Cmd,
  CmdEmpty,
  CmdGroup,
  CmdInput,
  CmdItem,
  CmdList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  MappedFormFields,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectVal,
} from '@terra-symposium/styling/ui';
import { Heading } from './heading.js';
import { QuizBlock } from './quiz.js';
import { EditorProvider, PortableTextEditable } from '@portabletext/editor';
import { Embed } from './blocks/embed.js';
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { DocsMd as DocsMarkdown } from './view.js';
import { NodePlugin } from '@portabletext/editor/plugins';
import { NodesBlock } from './blocks/nodes.js';
import { Raw } from './blocks/raw.js';
import { TsDocs } from './blocks/ts-docs.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';
import { DOCS_BLOCK_FIELDS } from './blocks/schema.js';
import { DOCS_BLOCK_TYPES } from '../../lib/docs/block-types.js';

// TYPES
import type { BlockObjectRenderProps, EditorSelectionPoint, InlineObjectRenderProps, PortableTextBlock, TextBlockRenderProps } from '@portabletext/editor';
import type { DocsBlockOpts, DocsBlockType, DocsEditorBlockType, DocsProps, DocsValue } from '../../lib/types.js';
import type { DocsHostAttch } from '../../lib/types.js';
import type { JSX, MouseEvent, MouseEventHandler, PointerEventHandler, ReactNode } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * A serialized Portable Text object with a string discriminator and preserved custom fields.
 */
type ContentMember = Record<string, unknown> & { _key?: string; _type: string };

/**
 * Portable Text block array after Docs-specific blocks have been adapted for the editor.
 */
type EditorVal = PortableTextBlock[];

/**
 * Type-erased renderer signature used to register heterogeneous custom block components.
 */
type BlockRenderer = (props: never) => JSX.Element | null;

/**
 * Props consumed by the editor change listener and its insertion dialogs.
 */
type ContentChangeListenerProps = {
  onChange: (content: unknown[]) => void;
  toolbar: boolean;
  actions?: ReactNode;
  attachments: DocsHostAttch[];
  blocks: DocsBlockOpts;
  nested: boolean;
};

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const INLINE_CODE_MARK = 'terra-inline-code';
const imgFile = /\.(?:png|jpe?g|gif|webp|svg|avif)$/iu;
const DOCS_INSERTIONS: readonly {
  label: string;
  type: DocsEditorBlockType | 'attachment';
  value: string;
}[] = [
  { label: 'Math', type: 'math', value: 'docs:math' },
  { label: 'Code', type: 'code', value: 'docs:code' },
  { label: 'Receive value', type: 'code', value: 'docs:code-received' },
  { label: 'Add attachment', type: 'attachment', value: 'docs:attachment' },
  { label: 'Nodes', type: 'nodes', value: 'docs:nodes' },
  { label: 'Quiz generator', type: 'quiz', value: 'docs:quiz' },
  { label: 'TypeScript docs', type: 'tsDocs', value: 'docs:tsDocs' },
  { label: 'Raw', type: 'raw', value: 'docs:raw' },
  { label: 'Table', type: 'table', value: 'docs:table' },
  { label: 'Callout', type: 'callout', value: 'docs:callout' },
];

// @terra-test-source docs.authoring.editor.erase-block-renderer
/**
 * Adapts a typed custom-block renderer to the editor's shared renderer registry.
 *
 * @param renderer Renderer whose props are inferred from its Portable Text block type.
 *
 * @returns The same renderer under the registry's erased prop contract.
 */
const eraseBlockRenderer = <Props,>(renderer: (props: Props) => JSX.Element | null): BlockRenderer => renderer as unknown as BlockRenderer;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// @terra-test-source docs.authoring.editor.change-listener
// hygiene-ignore single-use -- Portable Text registers this component as an editor listener; keep its hook and subscription boundary.
/**
 * Keeps host content synchronized with Portable Text and renders the optional insertion controls.
 *
 * @param o Callback that receives normalized Portable Text after editor changes.
 * @param t Whether this editor surface exposes the Docs toolbar and insertion dialogs.
 * @param a Optional actions rendered beside the insertion controls.
 * @param v Attachments available for link or visual insertion.
 * @param b Rich blocks enabled for the current editor surface.
 * @param n Whether the editor is nested inside another rich block.
 *
 * @returns Toolbar controls while enabled, or `null` when the surface hides the toolbar.
 */
function ContentChangeListener({ onChange: o, toolbar: t, actions: a, attachments: v, blocks: b, nested: n }: ContentChangeListenerProps): JSX.Element | null {
  const editor = useEditor();
  const val = useEditorSelector(
    editor,
    // @terra-test-source docs.authoring.editor.change-listener.read-value
    (s) => s.context.value,
  );
  const prev = useRef(val);
  const styleSelection = useRef<ReturnType<typeof selectors.getSelection>>(null);
  const nativeSelection = useRef<{ range: Range; backward: boolean; expanded: boolean } | null>(null);
  const cancelToolbarAction = useRef<(() => void) | null>(null);
  /**
   * Checks both range endpoints still belong to this editor, not a nested or replaced editor.
   *
   * @param range Native browser range.
   *
   * @return Whether the range is inside this exact editor.
   */
  const ownsRange = useCallback(
    // @terra-test-source docs.authoring.editor.change-listener.owns-native-range
    (range: Range): boolean => {
      const root = editor.dom.getEditorElement();
      const owners = [
        (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)?.closest('[data-pt-editor]'),
        (range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement)?.closest('[data-pt-editor]'),
      ];
      return Boolean(root && owners[0] === root && owners[1] === root);
    },
    [editor],
  );
  /**
   * Retain the actual user range while Portable Text's throttled selection update catches up.
   *
   * @param expandedOnly Whether collapsed selection updates should be ignored.
   *
   * @return No value; records the native selection belonging to this editor.
   */
  const rememberNativeSelection = useCallback(
    // @terra-test-source docs.authoring.editor.change-listener.capture-native-selection
    (expandedOnly = false): void => {
      const selection = document.getSelection();
      if (!selection || !selection.rangeCount || (expandedOnly && selection.isCollapsed)) return;
      const range = selection.getRangeAt(0);
      if (ownsRange(range)) {
        nativeSelection.current = {
          range: range.cloneRange(),
          backward: !range.collapsed && selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset,
          expanded: !range.collapsed,
        };
      }
    },
    [ownsRange],
  );
  useEffect(
    // @terra-test-source docs.authoring.editor.change-listener.native-selection-events
    () => {
      if (!t) return;
      // User input invalidates the previously captured range and any uncommitted toolbar action.
      // @terra-test-source docs.authoring.editor.change-listener.clear-native-selection
      const clear = (event: Event): void => {
        cancelToolbarAction.current?.();
        if (!(event.target instanceof Element && event.target.closest('[data-docs-main-toolbar]'))) nativeSelection.current = null;
      };
      // @terra-test-source docs.authoring.editor.change-listener.remember-native-event
      const remember = (event: Event): void => {
        if (event.target instanceof Node && editor.dom.getEditorElement()?.contains(event.target)) {
          nativeSelection.current = null;
          rememberNativeSelection();
        }
      };
      // @terra-test-source docs.authoring.editor.change-listener.capture-selection-change
      const selectionChange = (): void => rememberNativeSelection(true);
      document.addEventListener('keydown', clear, true);
      document.addEventListener('pointerdown', clear, true);
      document.addEventListener('beforeinput', clear, true);
      document.addEventListener('keyup', remember, true);
      document.addEventListener('pointerup', remember, true);
      document.addEventListener('selectionchange', selectionChange, true);
      return (
        // @terra-test-source docs.authoring.editor.change-listener.release-native-listeners
        () => {
          cancelToolbarAction.current?.();
          document.removeEventListener('keydown', clear, true);
          document.removeEventListener('pointerdown', clear, true);
          document.removeEventListener('beforeinput', clear, true);
          document.removeEventListener('keyup', remember, true);
          document.removeEventListener('pointerup', remember, true);
          document.removeEventListener('selectionchange', selectionChange, true);
        }
      );
    },
    [editor, rememberNativeSelection, t],
  );
  const [attchPickerOpen, setAttchPickerOpen] = useState(false);
  const [receivedValOpen, setReceivedValOpen] = useState(false);
  const [endpoint, setEndpoint] = useState('');
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [attchMode, setAttchMode] = useState<'embed' | 'link'>('embed');
  const [attchPath, setAttchPath] = useState('');
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(
    // @terra-test-source docs.authoring.editor.change-listener.toolbar-slot
    () => {
      if (!n) setToolbarSlot(document.querySelector<HTMLElement>('[data-docs-edit-toolbar-slot]'));
    },
    [n],
  );
  const enabled = new Set(enabledDocsBlocks(b));
  const attch = v.find(
    // @terra-test-source docs.authoring.editor.change-listener.find-attachment
    (i) => i.path === attchPath,
  );
  const visualEmbedAvailable = attch
    ? canEmbedAttch(attch, b)
    : v.some(
        // @terra-test-source docs.authoring.editor.change-listener.embed-availability
        (i) => canEmbedAttch(i, b),
      );
  const selectedMode = attchMode === 'embed' && visualEmbedAvailable && (!attch || canEmbedAttch(attch, b)) ? 'embed' : 'link';
  useEffect(
    // @terra-test-source docs.authoring.editor.change-listener.emit-change
    () => {
      if (prev.current === val) return;
      prev.current = val;
      o(toContentVal(val as EditorVal));
    },
    [o, val],
  );
  useEffect(
    // @terra-test-source docs.authoring.editor.change-listener.reset-toolbar
    () => {
      if (t) return;
      setAttchPickerOpen(false);
      setReceivedValOpen(false);
      setEndpoint('');
      setInsertMenuOpen(false);
      setAttchMode('embed');
      setAttchPath('');
    },
    [t],
  );
  // @terra-test-source docs.authoring.editor.change-listener.sync
  /**
   * Commits the editor's current snapshot through the host value callback.
   *
   * @returns No value; emits the converted content through the editor change callback.
   */
  const sync = (): void => o(toContentVal(editor.getSnapshot().context.value as EditorVal));
  // @terra-test-source docs.authoring.editor.change-listener.capture-toolbar-selection
  /**
   * Captures the current Portable Text selection before a toolbar pointer moves focus.
   */
  const captureToolbarSelection = (): void => {
    rememberNativeSelection(true);
    styleSelection.current = selectors.getSelection(editor.getSnapshot());
  };
  // @terra-test-source docs.authoring.editor.change-listener.run-action
  /**
   * Runs a toolbar action and restores editor focus after its control closes.
   *
   * @param event Button event whose default form submission must be prevented.
   * @param action Operation selected from the toolbar.
   *
   * @returns No value; applies the action and returns focus to the editor.
   */
  const run = (event: MouseEvent<HTMLButtonElement>, action: () => void): void => {
    event.preventDefault();
    cancelToolbarAction.current?.();
    const captured = nativeSelection.current;
    const range = captured?.range;
    nativeSelection.current = null;
    // @terra-test-source docs.authoring.editor.change-listener.apply-toolbar-selection
    const apply = (): void => {
      styleSelection.current = null;
      action();
      editor.send({ type: 'focus' });
    };
    if (!captured || !captured.expanded) {
      if (styleSelection.current) editor.send({ type: 'select', at: styleSelection.current });
      apply();
      return;
    }
    // A captured Range is live and can collapse when React replaces its nodes. Do not fall
    // back to an old caret when the user originally selected text.
    if (!range || range.collapsed || !ownsRange(range)) {
      styleSelection.current = null;
      toast.error('Selection changed. Select the text again.');
      return;
    }
    const snapshot = editor.getSnapshot();
    // @terra-test-source docs.authoring.editor.change-listener.native-range-point
    /**
     * Maps a native text endpoint to a verified Portable Text span using the editor's public DOM adapter.
     *
     * @param node Native endpoint node from the captured range.
     * @param offset Native endpoint offset in that node.
     *
     * @return Keyed Portable Text span endpoint, or undefined for unsupported/non-text selections.
     */
    const point = (node: Node, offset: number): EditorSelectionPoint | undefined => {
      for (const block of snapshot.context.value) {
        if (block._type !== 'block' || !Array.isArray(block.children)) continue;
        for (const child of block.children) {
          if (child._type !== 'span' || typeof child.text !== 'string') continue;
          const path: EditorSelectionPoint['path'] = [{ _key: block._key }, 'children', { _key: child._key }];
          const span = editor.dom.getChildNodes({ ...snapshot, context: { ...snapshot.context, selection: { anchor: { path, offset: 0 }, focus: { path, offset: child.text.length } } } }).find(
            // @terra-test-source docs.authoring.editor.change-listener.find-native-span
            (element) => element.contains(node),
          );
          if (!span || span.textContent !== child.text) continue;
          const prefix = document.createRange();
          prefix.selectNodeContents(span);
          prefix.setEnd(node, offset);
          const preceding = prefix.toString();
          if (preceding !== child.text.slice(0, preceding.length)) continue;
          return { path, offset: preceding.length };
        }
      }
      return undefined;
    };
    const start = point(range.startContainer, range.startOffset);
    const end = point(range.endContainer, range.endOffset);
    if (!start || !end) {
      toast.error('Selection changed. Select the text again.');
      return;
    }
    const desired = { anchor: captured?.backward ? end : start, focus: captured?.backward ? start : end };
    // hygiene-ignore single-use -- Snapshot live DOM Range text before reconciling the keyed selection asynchronously.
    const text = range.toString();
    // @terra-test-source docs.authoring.editor.change-listener.verify-native-selection
    const matches = (): boolean => {
      const curr = editor.getSnapshot();
      const selection = selectors.getSelection(curr);
      return Boolean(
        selection &&
        JSON.stringify(selection.anchor) === JSON.stringify(desired.anchor) &&
        JSON.stringify(selection.focus) === JSON.stringify(desired.focus) &&
        selectors.getSelectionText(curr) === text,
      );
    };
    if (matches()) {
      apply();
      return;
    }
    // Reconcile the actual native range using the editor's keyed selection API. An action
    // can only proceed once the resulting selection has exactly the verified endpoints and text.
    let finished = false;
    // @terra-test-source docs.authoring.editor.change-listener.await-native-selection
    const finish = (): void => {
      if (finished || !matches()) return;
      cancelToolbarAction.current?.();
      apply();
    };
    // hygiene-ignore single-use -- Register before sending the selection; cancellation must release this exact subscription.
    const subscription = editor.on(
      'selection',
      // @terra-test-source docs.authoring.editor.change-listener.observe-native-selection
      () => queueMicrotask(finish),
    );
    // hygiene-ignore single-use -- Start the bounded selection reconciliation deadline before sending; cancel the exact timer.
    const timeout = window.setTimeout(
      // @terra-test-source docs.authoring.editor.change-listener.expire-native-selection
      () => {
        cancelToolbarAction.current?.();
        toast.error('Selection changed. Select the text again.');
      },
      500,
    );
    cancelToolbarAction.current =
      // @terra-test-source docs.authoring.editor.change-listener.cancel-native-selection
      () => {
        finished = true;
        subscription.unsubscribe();
        window.clearTimeout(timeout);
        cancelToolbarAction.current = null;
      };
    editor.send({ type: 'select', at: desired });
    finish();
  };
  // @terra-test-source docs.authoring.editor.change-listener.insert-block
  /**
   * Inserts a new block of the requested type after the current editor selection.
   *
   * @param type Docs block type selected from the insertion menu.
   * @param override Optional values that replace defaults for the inserted block.
   *
   * @returns No value; sends the new block to the editor and synchronizes the host value.
   */
  const insertBlock = (type: DocsEditorBlockType, override?: Record<string, unknown>): void => {
    const blockVal: Record<string, unknown> = {
      ...defaultDocsBlock(type),
      _key: crypto.randomUUID(),
      ...(override ?? {}),
    };
    if (type === 'table') {
      // @terra-test-source docs.authoring.editor.change-listener.table-key
      /**
       * Creates a unique key for each new cell, row, and text member.
       *
       * @returns A UUID suitable for a Portable Text `_key` value.
       */
      const key = (): string => crypto.randomUUID();
      // @terra-test-source docs.authoring.editor.change-listener.table-cell
      /**
       * Builds a table cell containing one Portable Text paragraph.
       *
       * @param text Initial text displayed in the new cell.
       *
       * @returns A keyed cell object accepted by the table editor.
       */
      const cell = (text: string): Record<string, unknown> => ({
        _key: key(),
        _type: 'cell',
        content: [
          {
            _key: key(),
            _type: 'block',
            children: [{ _key: key(), _type: 'span', marks: [], text }],
            markDefs: [],
            style: 'normal',
          },
        ],
      });
      blockVal.header = 'Table';
      blockVal.rows = [
        { _key: key(), _type: 'row', cells: [cell('Header'), cell('Header')] },
        { _key: key(), _type: 'row', cells: [cell('Cell'), cell('Cell')] },
      ];
    }
    editor.send({
      type: 'insert.block object',
      blockObject: { name: type, value: blockVal },
      placement: 'after',
    } as never);
    sync();
    editor.send({ type: 'focus' });
  };
  // @terra-test-source docs.authoring.editor.change-listener.choose-insertion
  /**
   * Applies an insertion-menu choice and dismisses the menu.
   *
   * @param action Callback for the selected menu item.
   */
  const choose = (action: () => void): void => {
    action();
    setInsertMenuOpen(false);
  };
  const controls = t ? (
    <div className={toolbarSlot ? 'not-prose' : 'not-prose sticky top-3 z-20 mb-3'}>
      <ErrBoundary name="ContentToolbar">
        <div
          className="mdxeditor-toolbar not-prose relative z-10 box-border flex w-full min-w-0 flex-wrap items-center justify-between gap-0.5 rounded-lg border border-primary-6 bg-primary-3 px-2 py-1 text-primary-12 shadow-lg shadow-primary-12/20 print:hidden"
          data-docs-main-toolbar
          role="toolbar"
          aria-label="Editor controls"
        >
          {a && (
            <>
              {a}
              <div className="hidden h-6 w-px bg-primary-5 sm:block" />
            </>
          )}
          <div className={cn(DOCS_LAYOUT_CLASSES.compactRow, 'min-w-0 max-w-full flex-wrap')}>
            <Select
              onValueChange={
                // @terra-test-source docs.authoring.editor.change-listener.change-style
                (s) => {
                  if (styleSelection.current) editor.send({ type: 'select', at: styleSelection.current });
                  editor.send({ type: 'style.toggle', style: s } as never);
                  styleSelection.current = null;
                  editor.send({ type: 'focus' });
                }
              }
            >
              <SelectTrigger
                className="w-32 sm:w-36"
                size="sm"
                aria-label="Block type"
                onPointerDownCapture={
                  // @terra-test-source docs.authoring.editor.change-listener.capture-style-selection
                  () => {
                    styleSelection.current = selectors.getSelection(editor.getSnapshot());
                  }
                }
              >
                <SelectVal placeholder="Text" />
              </SelectTrigger>
              <SelectContent align="start">
                {[
                  { title: 'Normal', value: 'normal' },
                  { title: 'Heading 2', value: 'h2' },
                  { title: 'Heading 3', value: 'h3' },
                  { title: 'Heading 4', value: 'h4' },
                  { title: 'Heading 5', value: 'h5' },
                  { title: 'Heading 6', value: 'h6' },
                  { title: 'Quote', value: 'blockquote' },
                ].map(
                  // @terra-test-source docs.authoring.editor.change-style.options
                  ({ title: t, value: v }) => (
                    <SelectItem key={v} value={v}>
                      {t}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <div className="mx-1 hidden h-6 w-px bg-primary-5 sm:block" />
            {[
              { Icon: BoldIcon, decorator: 'strong', label: 'Bold' },
              { Icon: ItalicIcon, decorator: 'em', label: 'Italic' },
              { Icon: UnderlineIcon, decorator: 'underline', label: 'Underline' },
              { Icon: StrikethroughIcon, decorator: 'strike-through', label: 'Strikethrough' },
            ].map(
              // @terra-test-source docs.authoring.editor.format-buttons
              ({ Icon, decorator: d, label: l }) => (
                <ToolbarButton
                  key={l}
                  label={l}
                  onPointerDownCapture={captureToolbarSelection}
                  onMouseDown={
                    // @terra-test-source docs.authoring.editor.toggle-decorator
                    (event) =>
                      run(
                        event,
                        // @terra-test-source docs.authoring.editor.send-decorator
                        () => editor.send({ type: 'decorator.toggle', decorator: d } as never),
                      )
                  }
                >
                  <Icon className="size-4" aria-hidden="true" />
                </ToolbarButton>
              ),
            )}
            <ToolbarButton
              label="Link"
              onPointerDownCapture={captureToolbarSelection}
              onMouseDown={
                // @terra-test-source docs.authoring.editor.insert-link
                (e) =>
                  run(
                    e,
                    // @terra-test-source docs.authoring.editor.prompt-link
                    () => {
                      // Preserve the same selected text across the native URL prompt.
                      const selection = selectors.getSelection(editor.getSnapshot());
                      const href = window.prompt('Link URL');
                      if (href) {
                        if (selection) editor.send({ type: 'select', at: selection });
                        editor.send({
                          type: 'annotation.add',
                          annotation: { name: 'link', value: { href } },
                        } as never);
                      }
                    },
                  )
              }
            >
              <LinkIcon className="size-4" aria-hidden="true" />
            </ToolbarButton>
          </div>
          <div className="ml-auto flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5 sm:flex-none">
            <ErrBoundary name="DocsAttachmentPicker">
              <Dialog
                open={attchPickerOpen}
                onOpenChange={
                  // @terra-test-source docs.authoring.editor.attachment-picker.open-change
                  (n) => {
                    setAttchPickerOpen(n);
                    if (!n) setAttchPath('');
                  }
                }
              >
                <DialogContent size="xs" className="space-y-4">
                  <div>
                    <DialogTitle>Add attachment</DialogTitle>
                    <DialogDescription className="mt-2">Select an existing document attachment, then choose how it should appear.</DialogDescription>
                  </div>
                  <MappedFormFields
                    data={[
                      {
                        type: 'select',
                        label: 'Document attachment',
                        placeholder: 'Select an attachment',
                        value: attchPath,
                        onValueChange: setAttchPath,
                        options: v.map(
                          // @terra-test-source docs.authoring.editor.attachment-picker.options
                          (i) => ({ value: i.path, label: i.name }),
                        ),
                      },
                    ]}
                  />
                  <div className={DOCS_LAYOUT_CLASSES.controlRow} aria-label="Attachment format" role="group">
                    {visualEmbedAvailable && (
                      <Button
                        aria-pressed={selectedMode === 'embed'}
                        className="flex-1"
                        onClick={
                          // @terra-test-source docs.authoring.editor.attachment-picker.set-embed
                          () => {
                            setAttchMode('embed');
                          }
                        }
                        size="sm"

                        variant={selectedMode === 'embed' ? 'default' : 'outline'}
                      >
                        Visual embed
                      </Button>
                    )}
                    <Button
                      aria-pressed={selectedMode === 'link'}
                      className="flex-1"
                      onClick={
                        // @terra-test-source docs.authoring.editor.attachment-picker.set-link
                        () => {
                          setAttchMode('link');
                        }
                      }
                      size="sm"

                      variant={selectedMode === 'link' ? 'default' : 'outline'}
                    >
                      Text link
                    </Button>
                  </div>
                  <Button
                    className="w-full"
                    disabled={!attch}
                    onClick={
                      // @terra-test-source docs.authoring.editor.attachment-picker.insert
                      () => {
                        if (!attch) return;
                        let member: Record<string, unknown>;
                        if (selectedMode === 'link') {
                          const linkKey = crypto.randomUUID();
                          member = {
                            _key: crypto.randomUUID(),
                            _type: 'block',
                            children: [
                              {
                                _key: crypto.randomUUID(),
                                _type: 'span',
                                marks: [linkKey],
                                text: attch.name,
                              },
                            ],
                            markDefs: [
                              {
                                _key: linkKey,
                                _type: 'link',
                                href: attch.path,
                              },
                            ],
                            style: 'normal',
                          };
                        } else if (imgFile.test(attch.name)) {
                          member = {
                            _key: crypto.randomUUID(),
                            _type: 'docImage',
                            alt: attch.name,
                            title: attch.name,
                            url: attch.path,
                          };
                        } else {
                          member = {
                            _key: crypto.randomUUID(),
                            _type: 'embed',
                            src: attch.path,
                            title: attch.name,
                          };
                        }
                        if (member._type === 'block') {
                          editor.send({
                            type: 'insert.block',
                            block: { ...member, _type: 'block' },
                            placement: 'after',
                          } as never);
                        } else {
                          editor.send({
                            type: 'insert.block object',
                            blockObject: { name: String(member._type), value: member },
                            placement: 'after',
                          } as never);
                        }
                        sync();
                        editor.send({ type: 'focus' });
                        setAttchPickerOpen(false);
                      }
                    }
                  >
                    {selectedMode === 'embed' ? 'Insert visual attachment' : 'Insert text link'}
                  </Button>
                </DialogContent>
              </Dialog>
            </ErrBoundary>
            <Popover open={insertMenuOpen} onOpenChange={setInsertMenuOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="size-9 shrink-0 p-0" aria-label="Insert content" aria-expanded={insertMenuOpen} title="Insert content">
                  <AddIcon className="size-4" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" sideOffset={8} className="w-80 overflow-hidden p-0">
                <Cmd>
                  <CmdInput autoFocus className="border-b border-primary-5 py-3" placeholder="Search content…" />
                  <CmdList className="max-h-80 p-1.5">
                    <CmdEmpty>No content types found.</CmdEmpty>
                    {b.inlineMath !== false && (
                      <CmdGroup heading="Inline" className="px-1 py-2 [&_[cmdk-group-items]]:grid [&_[cmdk-group-items]]:grid-cols-2 [&_[cmdk-group-items]]:gap-1">
                        <CmdItem
                          className="min-w-0 px-3 py-2"
                          value="inline:docs:math"
                          keywords={['Docs', 'Math']}
                          onSelect={
                            // @terra-test-source docs.authoring.editor.insert-inline-math
                            () =>
                              choose(
                                // @terra-test-source docs.authoring.editor.build-inline-math
                                () => {
                                  editor.send({
                                    type: 'insert.inline object',
                                    inlineObject: {
                                      name: 'math',
                                      value: { code: 'E = mc^2', inline: true },
                                    },
                                  } as never);
                                  sync();
                                  editor.send({ type: 'focus' });
                                },
                              )
                          }
                        >
                          Math
                        </CmdItem>
                      </CmdGroup>
                    )}
                    <CmdGroup heading="Block" className="border-t border-primary-5 px-1 py-2 [&_[cmdk-group-items]]:grid [&_[cmdk-group-items]]:grid-cols-2 [&_[cmdk-group-items]]:gap-1">
                      {DOCS_INSERTIONS.filter(
                        // @terra-test-source docs.authoring.editor.insertions.filter
                        (c) => {
                          if (c.value === 'docs:code-received') return enabled.has('code');
                          if (c.type === 'attachment') return true;
                          if (!enabled.has(c.type)) return false;
                          return !n || !['tabs', 'accordion', 'callout'].includes(c.type);
                        },
                      ).map(
                        // @terra-test-source docs.authoring.editor.insertions.render-items
                        (c) => (
                          <CmdItem
                            className="min-w-0 px-3 py-2"
                            key={c.value}
                            value={`block:${c.value}`}
                            keywords={['Docs', c.label, c.type]}
                            onSelect={
                              // @terra-test-source docs.authoring.editor.insertions.select
                              () =>
                                choose(
                                  // @terra-test-source docs.authoring.editor.insertions.choose-received
                                  () => {
                                    if (c.type === 'attachment') setAttchPickerOpen(true);
                                    else if (c.value === 'docs:code-received') setReceivedValOpen(true);
                                    else {
                                      const insertion = DOCS_INSERTIONS.find(
                                        // @terra-test-source docs.authoring.editor.insertions.find
                                        (candidate) => candidate.value === c.value,
                                      );
                                      if (insertion && insertion.type !== 'attachment') insertBlock(insertion.type);
                                    }
                                  },
                                )
                            }
                          >
                            {c.label}
                          </CmdItem>
                        ),
                      )}
                    </CmdGroup>
                  </CmdList>
                </Cmd>
              </PopoverContent>
            </Popover>
          </div>
          <Dialog
            open={receivedValOpen}
            onOpenChange={
              // @terra-test-source docs.authoring.editor.received-value.open-change
              (o) => {
                setReceivedValOpen(o);
                if (!o) setEndpoint('');
              }
            }
          >
            <DialogContent aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>Receive value</DialogTitle>
              </DialogHeader>
              <MappedFormFields
                data={[
                  {
                    type: 'input',
                    id: 'docs-received-code-endpoint',
                    label: 'API endpoint',
                    value: endpoint,
                    // @terra-test-source docs.authoring.editor.received-value.input
                    onValueChange: setEndpoint,
                    placeholder: '/api/docs?action=testimonials',
                  },
                ]}
              />
              <div className={DOCS_LAYOUT_CLASSES.dialogActions}>
                <Button
                  variant="outline"
                  onClick={
                    // @terra-test-source docs.authoring.editor.received-value.cancel
                    () => {
                      setEndpoint('');
                      setReceivedValOpen(false);
                    }
                  }
                >
                  Cancel
                </Button>
                <Button
                  disabled={!endpoint.trim()}
                  onClick={
                    // @terra-test-source docs.authoring.editor.received-value.insert
                    () => {
                      const src = endpoint.trim();
                      if (!src) return;
                      insertBlock('code', { language: 'json', source: src, value: '' });
                      setEndpoint('');
                      setReceivedValOpen(false);
                    }
                  }
                >
                  Receive value
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </ErrBoundary>
    </div>
  ) : null;
  return toolbarSlot && controls ? createPortal(controls, toolbarSlot) : controls;
}
const editorNodeComps: {
  renderers: Record<string, BlockRenderer>;
  /**
   * Synchronizes editor snapshots with the host and exposes insertion controls when this editor allows them.
   */
  ContentChangeListener: (props: ContentChangeListenerProps) => JSX.Element | null;
} = {
  renderers: {
    callout: eraseBlockRenderer(renderCallout),
    code: eraseBlockRenderer(renderCode),
    docImage: eraseBlockRenderer(renderImage),
    embed: eraseBlockRenderer(
      // @terra-test-source docs.authoring.editor.renderer.embed
      ({ attributes: a, children: c, node: n }: BlockObjectRenderProps): JSX.Element => (
        <div {...a} data-docs-editor-block="Embed">
          <Embed block={n as unknown as import('../../lib/types.js').DocsBlock<'embed'>} />
          {c}
        </div>
      ),
    ),
    math: eraseBlockRenderer(renderMathBlock),
    nodes: eraseBlockRenderer(
      // @terra-test-source docs.authoring.editor.renderer.nodes
      ({ attributes: a, children: c, node: n }: BlockObjectRenderProps): JSX.Element => (
        <div {...a} data-docs-editor-block="Diagram">
          <NodesBlock block={n as unknown as import('../../lib/types.js').DocsBlock<'nodes'>} />
          {c}
        </div>
      ),
    ),
    quiz: eraseBlockRenderer(
      // @terra-test-source docs.authoring.editor.renderer.quiz
      ({ attributes: a, children: c, node: n }: BlockObjectRenderProps): JSX.Element => (
        <div {...a} data-docs-editor-block="Quiz generator">
          <QuizBlock data={(n as unknown as { data?: unknown }).data} />
          {c}
        </div>
      ),
    ),
    raw: eraseBlockRenderer(
      // @terra-test-source docs.authoring.editor.renderer.raw
      ({ attributes: a, children: c, node: n, readOnly: r, blocks: b }: BlockObjectRenderProps & { blocks: DocsBlockOpts }): JSX.Element => (
        <div {...a} data-docs-editor-block="Raw Markdown">
          {r ? <DocsMarkdown markdown={typeof n.markdown === 'string' ? n.markdown : ''} options={b} /> : <Raw block={n as unknown as import('../../lib/types.js').DocsBlock<'raw'>} />}
          {c}
        </div>
      ),
    ),
    table: eraseBlockRenderer(renderTable),
    tsDocs: eraseBlockRenderer(
      // @terra-test-source docs.authoring.editor.renderer.tsdocs
      ({ attributes: a, children: c, node: n }: BlockObjectRenderProps) => (
        <div {...a} data-docs-editor-block="TypeScript docs">
          <TsDocs block={n as unknown as import('../../lib/types.js').DocsBlock<'tsDocs'>} />
          {c}
        </div>
      ),
    ),
  },
  ContentChangeListener,
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Determines whether the document allows an attachment to use its image or embed block type.
 *
 * @param attch Attachment whose filename determines whether it uses an image or embed block.
 * @param blocks - Per-document enabled block configuration.
 *
 * @returns `true` when the document enables the matching visual renderer.
 */
// @terra-test-source docs.authoring.editor.attachment-picker.can-embed
function canEmbedAttch(attch: DocsHostAttch, blocks: DocsBlockOpts): boolean {
  return imgFile.test(attch.name) ? blocks.docImage !== false : blocks.embed !== false;
}

/**
 * Renders a compact toolbar control that preserves editor focus and exposes an accessible label.
 *
 * @param children - Icon or other visual content inside the control.
 * @param label - Accessible action name used for the button label and tooltip.
 * @param onMouseDown - Handler invoked before the button changes editor focus.
 * @param onPointerDownCapture - Captures the current selection before focus can move.
 *
 * @returns The shared Styling button configured for this editor action.
 */
// @terra-test-source docs.authoring.editor.toolbar-button
function ToolbarButton({
  children,
  label,
  onMouseDown,
  onPointerDownCapture,
}: {
  children: ReactNode;
  label: string;
  onMouseDown: MouseEventHandler<HTMLButtonElement>;
  onPointerDownCapture: PointerEventHandler<HTMLButtonElement>;
}): JSX.Element {
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onPointerDownCapture={onPointerDownCapture} onMouseDown={onMouseDown}>
      {children}
    </Button>
  );
}

/**
 * Narrows an unknown value to a Portable Text object with a string discriminator.
 *
 * @param v - Value read from stored or editor-produced content.
 *
 * @returns `true` when the value is a non-array object with a string `_type`.
 */
// @terra-test-source docs.authoring.editor.normalize.member
function isMem(v: unknown): v is ContentMember {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v) && typeof (v as { _type?: unknown })._type === 'string');
}

/**
 * Narrows a wrapped Portable Text member that can be restored to its original source.
 *
 * @param val - Candidate member produced by the Portable Text editor.
 *
 * @returns `true` when the member has a string `_key`.
 */
// @terra-test-source docs.authoring.editor.normalize.preserved-member
function isPreservedMember(val: unknown): val is ContentMember {
  return isMem(val) && typeof val._key === 'string';
}

/**
 * Converts nested Docs content arrays to Portable Text while passing scalar values through.
 *
 * @param val - Nested content stored in a Docs component, or another preserved value.
 * @param opts - Block options applied while normalizing nested content.
 *
 * @returns Editor-ready content for arrays, or the original value otherwise.
 */
// @terra-test-source docs.authoring.editor.normalize.nested-content
function normNestedContent(val: unknown, opts: DocsBlockOpts): unknown {
  return Array.isArray(val) ? toEditorVal(val, opts) : val;
}

/**
 * Converts inline Portable Text objects to editor-safe children while preserving unsupported source.
 *
 * @param val Stored Portable Text children.
 * @param opts Enabled block capabilities used to retain supported inline math.
 *
 * @returns Child members with unsupported source preserved behind editor aliases.
 */
// @terra-test-source docs.authoring.editor.normalize.text-children
function normTextChildren(val: unknown, opts: DocsBlockOpts, parentKey = 'legacy-text'): unknown[] {
  if (typeof val === 'string') return [{ _key: `${parentKey}-text`, _type: 'span', marks: [], text: val }];
  if (!Array.isArray(val)) return [];
  return val.map(
    // @terra-test-source docs.authoring.editor.normalize.text-child
    (c) => {
      if (!isMem(c)) return c;
      if (c._type === 'span')
        return {
          ...c,
          marks: (Array.isArray(c.marks) ? c.marks : []).map(
            // @terra-test-source docs.authoring.editor.normalize.mark
            (mark: unknown) => (mark === 'code' ? INLINE_CODE_MARK : mark),
          ),
        };
      if (c._type === 'todoInline') return c;
      if (c._type === 'math' && opts.inlineMath !== false) return c;
      return {
        ...(c._key ? { _key: c._key } : {}),
        _type: 'todoInline',
        source: c,
      };
    },
  );
}

/**
 * Restores source wrappers and the stored spelling of Docs marks for edited text children.
 *
 * @param val Editor child value after user edits.
 *
 * @returns Original preserved children, with temporary aliases removed.
 */
// @terra-test-source docs.authoring.editor.normalize.restore-children
function restoreTextChildren(val: unknown): unknown {
  if (!Array.isArray(val)) return val;
  return val.map(
    // @terra-test-source docs.authoring.editor.normalize.restore-child
    (c) => {
      if (!isMem(c)) return c;
      if (c._type === 'todoInline' && isPreservedMember(c.source)) return c.source;
      if (c._type === 'span' && Array.isArray(c.marks))
        return {
          ...c,
          marks: c.marks.map(
            // @terra-test-source docs.authoring.editor.normalize.restore-mark
            (mark: unknown) => (mark === INLINE_CODE_MARK ? 'code' : mark),
          ),
        };
      return c;
    },
  );
}

/**
 * Translates stored Docs text blocks and nested aliases into Portable Text editor members.
 *
 * @param val - Stored Docs content to convert into editor blocks.
 * @param opts - Per-document block options that control nested content conversion.
 *
 * @returns Portable Text members ready for the Docs editor.
 */
// @terra-test-source docs.authoring.editor.normalize.to-editor
function toEditorVal(val: unknown[], opts: DocsBlockOpts = {}): EditorVal {
  return val
    .filter(
      // @terra-test-source docs.authoring.editor.normalize.editor-block
      isMem,
    )
    .map(
      // @terra-test-source docs.authoring.editor.normalize.content-block
      (m) => {
        if (m._type === 'tabs' || m._type === 'accordion')
          return {
            _key: m._key,
            _type: 'raw',
            markdown: docsValueToMarkdown([m] as unknown as Parameters<typeof docsValueToMarkdown>[0]),
          } as unknown as PortableTextBlock;
        if (m._type === 'block') {
          const { children, c, ...rest } = m;
          return {
            ...rest,
            _type: 'block',
            children: normTextChildren(Array.isArray(children) || typeof children === 'string' ? children : c, opts, typeof m._key === 'string' ? m._key : 'legacy-text'),
          } as unknown as PortableTextBlock;
        }
        if (m._type === 'todoBlock') return m as unknown as PortableTextBlock;
        if (DOCS_BLOCK_TYPES.includes(m._type as DocsBlockType)) {
          if (opts[m._type as DocsBlockType] === false)
            return {
              _key: m._key,
              _type: 'todoBlock',
              source: m,
            } as unknown as PortableTextBlock;
          if (m._type === 'callout')
            return {
              ...m,
              content: normNestedContent(m.content, opts),
            } as unknown as PortableTextBlock;
          if (m._type === 'table')
            return {
              ...m,
              rows: Array.isArray(m.rows)
                ? m.rows.map(
                    // @terra-test-source docs.authoring.editor.normalize.editor-row
                    (row: unknown) =>
                      isMem(row)
                        ? {
                            ...row,
                            cells: Array.isArray(row.cells)
                              ? row.cells.map(
                                  // @terra-test-source docs.authoring.editor.normalize.editor-cell
                                  (cell: unknown) =>
                                    isMem(cell)
                                      ? {
                                          ...cell,
                                          content: normNestedContent(cell.content, opts),
                                        }
                                      : cell,
                                )
                              : row.cells,
                          }
                        : row,
                  )
                : m.rows,
            } as unknown as PortableTextBlock;
          return m as unknown as PortableTextBlock;
        }
        return {
          _key: m._key,
          _type: 'todoBlock',
          source: m,
        } as unknown as PortableTextBlock;
      },
    );
}

/**
 * Restores editor aliases and nested source wrappers to the Docs content model.
 *
 * @param val Editor block array after user edits.
 *
 * @returns Docs content with temporary aliases removed and nested callout/table content restored.
 */
// @terra-test-source docs.authoring.editor.normalize.to-content
function toContentVal(val: EditorVal): unknown[] {
  return val.map(
    // @terra-test-source docs.authoring.editor.normalize.to-content-block
    (block) => {
      const b = block as unknown as ContentMember;
      // prettier-ignore
      if (b._type === 'block') return { ...b, _type: 'block', children: restoreTextChildren(b.children) };
      if (b._type === 'todoBlock' && isPreservedMember(b.source)) return b.source;
      // prettier-ignore
      if (b._type === 'callout') return { ...b, content: Array.isArray(b.content) ? toContentVal(b.content as EditorVal) : b.content, };
      if (b._type === 'table')
        return {
          ...b,
          rows: Array.isArray(b.rows)
            ? b.rows.map(
                // @terra-test-source docs.authoring.editor.normalize.content-row
                (r: unknown) =>
                  isMem(r)
                    ? {
                        ...r,
                        cells: Array.isArray(r.cells)
                          ? r.cells.map(
                              // @terra-test-source docs.authoring.editor.normalize.content-cell
                              (c: unknown) =>
                                isMem(c)
                                  ? {
                                      ...c,
                                      content: Array.isArray(c.content) ? toContentVal(c.content as EditorVal) : c.content,
                                    }
                                  : c,
                            )
                          : r.cells,
                      }
                    : r,
              )
            : b.rows,
        };
      return b;
    },
  );
}

/**
 * Selects the semantic HTML or Docs heading element for one Portable Text style.
 *
 * @param style Stored block style such as `normal`, `blockquote`, or `h2`.
 * @param children Rendered inline children for the block.
 * @param readOnly Whether viewer-mode heading anchors should be added.
 *
 * @returns The selected heading, blockquote, or paragraph element.
 */
// @terra-test-source docs.authoring.editor.render-text-style
function renderTextStyle(style: unknown, children: ReactNode, readOnly: boolean): JSX.Element {
  if (style === 'blockquote') return <blockquote>{children}</blockquote>;
  if (typeof style === 'string' && HygieneRegex.REGEX_H_2_6_REGEX().test(style) && readOnly) return <Heading level={style as 'h2' | 'h3' | 'h4' | 'h5' | 'h6'}>{children}</Heading>;
  if (typeof style === 'string' && HygieneRegex.REGEX_H_1_6_U_REGEX().test(style)) return createElement(style, {}, children);
  return <p>{children}</p>;
}

// @terra-test-source docs.authoring.editor.content-text-block
// hygiene-ignore single-use -- The editor schema registers this renderer by component identity for text blocks.
/**
 * Renders a Portable Text paragraph or list item with Docs heading, list, and blockquote semantics.
 *
 * @param attrs Portable Text attributes that must remain on the editable root.
 * @param children Rendered inline content for the paragraph.
 * @param n Text block fields controlling style, list marker, and nesting level.
 * @param readOnly Whether viewer-mode heading anchors should be included.
 *
 * @returns The styled paragraph or list wrapper while preserving editor attributes.
 */
function ContentTextBlock({ attributes: attrs, children, node: n, readOnly }: TextBlockRenderProps): JSX.Element {
  const content = renderTextStyle(n.style, children, readOnly);
  if (!n.listItem)
    return (
      <div {...attrs} data-level={n.level} data-style={n.style}>
        {content}
      </div>
    );
  return (
    <div {...attrs} data-level={n.level ?? 1} data-list-item={n.listItem}>
      {n.listItem === 'number' ? (
        <OrderedListItem block={n} level={n.level ?? 1}>
          {content}
        </OrderedListItem>
      ) : (
        <ul
          className="list-outside list-disc pl-6 leading-6"
          data-docs-list-level={n.level ?? 1}
          style={{
            marginInlineStart: `${Math.max(0, (n.level ?? 1) - 1) * 1.5}rem`,
          }}
        >
          <li data-level={n.level ?? 1} data-list-item={n.listItem}>
            {content}
          </li>
        </ul>
      )}
    </div>
  );
}

// @terra-test-source docs.authoring.editor.unsupported-block
// hygiene-ignore single-use -- The editor schema registers this fallback block renderer by component identity.
/**
 * Keeps an unsupported block visible and retains its source for a later editor round trip.
 *
 * @param attrs Portable Text DOM attributes to preserve on the wrapper.
 * @param children Nested editor children associated with the unsupported member.
 * @param node Unsupported block with its original payload in `source` when available.
 *
 * @returns A non-editable notice and JSON source preview.
 */
function UnsupportedBlock({ attributes: attrs, children, node }: BlockObjectRenderProps): JSX.Element {
  const src = isPreservedMember(node.source) ? node.source : (node as unknown as ContentMember);
  return (
    <div {...attrs} contentEditable={false} data-docs-unsupported-block={src._type}>
      <p className="text-sm text-primary-10">Unsupported document block ({src._type}) retained in source.</p>
      <CodeBlock>
        <CodeBlockContent wrap>{JSON.stringify(src, null, 2)}</CodeBlockContent>
      </CodeBlock>
      {children}
    </div>
  );
}

// @terra-test-source docs.authoring.editor.unsupported-inline
// hygiene-ignore single-use -- The editor schema registers this fallback inline renderer by component identity.
/**
 * Keeps unsupported inline content readable while preserving its original source value.
 *
 * @param attrs Portable Text DOM attributes to preserve on the wrapper.
 * @param children Nested inline content associated with the unsupported member.
 * @param node Unsupported inline member with its original payload in `source` when available.
 *
 * @returns A non-editable span using the stored text or a visible type label.
 */
function UnsupportedInline({ attributes: attrs, children, node }: InlineObjectRenderProps): JSX.Element {
  const src = isPreservedMember(node.source) ? node.source : (node as unknown as ContentMember);
  return (
    <span {...attrs} contentEditable={false} data-docs-unsupported-inline={src._type}>
      {typeof src.text === 'string' ? src.text : `[Unsupported ${src._type}]`}
      {children}
    </span>
  );
}

/**
 * Rejects tabs, accordions, or callouts nested inside another group or callout.
 *
 * @param v Editor value or nested object to inspect recursively.
 * @param d Number of enclosing group/callout blocks already encountered.
 *
 * @returns `true` for valid content or the nesting error message.
 */
// @terra-test-source docs.authoring.editor.valid-nesting
function validNesting(v: unknown, d = 0): true | string {
  if (Array.isArray(v)) {
    for (const item of v) {
      const result = validNesting(item, d);
      if (result !== true) return result;
    }
  } else if (v && typeof v === 'object') {
    const member = v as Record<string, unknown>;
    const nDepth = d + (typeof member._type === 'string' && ['accordion', 'callout', 'tabs'].includes(member._type) ? 1 : 0);
    if (nDepth > 1) return 'Tabs, accordions, and callouts cannot be nested inside another tabs, accordion, or callout block.';
    for (const child of Object.values(member)) {
      const result = validNesting(child, nDepth);
      if (result !== true) return result;
    }
  }
  return true;
}

/**
 * Renders a numbered list item with a start value continued from adjacent items at the same level.
 *
 * @param block Portable Text block whose position determines the ordered-list counter.
 * @param children Rendered content of this list item.
 * @param level Nesting level used for indentation and sibling selection.
 *
 * @returns An ordered list containing the current list item and computed start value.
 */
// @terra-test-source docs.authoring.editor.ordered-list-item
function OrderedListItem({ block, children, level }: { block: PortableTextBlock; children: ReactNode; level: number }): JSX.Element {
  const val = useEditorSelector(useEditor(), selectors.getValue);
  const index = val.findIndex(
    // @terra-test-source docs.authoring.editor.ordered-list-item.find-index
    (c) => c._key === block._key,
  );
  let start = 1;
  if (index >= 0) {
    for (let cursor = index - 1; cursor >= 0; cursor--) {
      const prev = val[cursor];
      if (!prev?.listItem) break;
      const prevLevel = Number(prev.level ?? 1);
      if (prevLevel < level) break;
      if (prevLevel > level) continue;
      if (prev.listItem !== 'number') break;
      start++;
    }
  }
  return (
    <ol className="list-outside list-decimal pl-6 leading-6" data-docs-list-level={level} start={start} style={{ marginInlineStart: `${Math.max(0, level - 1) * 1.5}rem` }}>
      <li data-level={level} data-list-item="number">
        {children}
      </li>
    </ol>
  );
}

const defaultBlocks: DocsBlockOpts = {};

/**
 * Edits a Docs Portable Text body with enabled rich-text and custom block controls.
 *
 * @param content Initial or replacement Docs content to edit.
 * @param onChange Receives preserved Docs content after editor changes.
 * @param readOnly Whether the editor should render in viewer mode.
 * @param resetKey Key that resets the editor when the host switches documents or versions.
 * @param nested Whether this editor is already inside a nestable Docs block.
 * @param toolbar Whether to show Docs insertion and formatting controls.
 * @param docsAttchs Attachments available to the insertion and preview controls.
 * @param toolbarActions Additional host-provided controls displayed with the toolbar.
 * @param blocks Per-document switches controlling supported Docs block types.
 * @param className Optional classes for the editor container.
 * @param contentClassName Optional classes for the editable content surface.
 *
 * @returns The configured Portable Text editor with block adapters and optional toolbar controls.
 */
// @terra-test-source docs.authoring.editor.wrapper
export function ContentEditor({
  content = [],
  onChange,
  readOnly = false,
  resetKey,
  nested = false,
  toolbar = true,
  docsAttachments: docsAttchs = [],
  toolbarActions,
  blocks = defaultBlocks,
  className,
  contentClassName,
}: {
  content?: unknown[];
  onChange?: (content: unknown[]) => void;
  readOnly?: boolean;
  resetKey?: string;
  nested?: boolean;
  toolbar?: boolean;
  docsAttachments?: DocsHostAttch[];
  toolbarActions?: ReactNode;
  blocks?: DocsBlockOpts;
  className?: string;
  contentClassName?: string;
}): JSX.Element {
  // Keep the node renderers and editable surface stable when only toolbar state changes.
  const surfaces = {
    nodes: useMemo(
      // @terra-test-source docs.authoring.editor.memo.nodes
      () => (
        <NodePlugin
          nodes={[
            defineTextBlock({
              type: 'block',
              render: ContentTextBlock,
            }),
            ...Object.keys(editorNodeComps.renderers)
              .filter(
                // @terra-test-source docs.authoring.editor.plugin.enabled-filter
                (t) => blocks[t as DocsBlockType] !== false,
              )
              .map(
                // @terra-test-source docs.authoring.editor.plugin.block-node
                (t) =>
                  defineBlockObject({
                    type: t,
                    // @terra-test-source docs.authoring.editor.plugin.render-block
                    render: (props) => editorNodeComps.renderers[t]!({ ...props, readOnly, blocks } as never) ?? <></>,
                  }),
              ),
            ...(blocks.inlineMath === false
              ? []
              : [
                  defineInlineObject({
                    type: 'math',
                    // @terra-test-source docs.authoring.editor.plugin.inline-math
                    render: (p) => <MathInline {...p} />,
                  }),
                ]),
            defineBlockObject({ type: 'todoBlock', render: UnsupportedBlock }),
            defineInlineObject({ type: 'todoInline', render: UnsupportedInline }),
          ]}
        />
      ),
      [blocks, readOnly],
    ),
    canvas: useMemo(
      // @terra-test-source docs.authoring.editor.memo.canvas
      () => (
        <PortableTextEditable
          aria-label={readOnly ? (nested ? undefined : 'Document viewer') : 'Document editor'}
          aria-readonly={readOnly || undefined}
          className={cn(
            'copy mx-auto flex max-w-3xl flex-col gap-y-3 text-base leading-8 text-primary-12 [&_a:not([data-docs-flow-node-link])]:text-secondary-10 [&_a:not([data-docs-flow-node-link])]:underline [&_h2]:mb-3 [&_h2]:mt-10 [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mb-3 [&_h3]:mt-8 [&_h3]:text-2xl [&_h3]:font-semibold [&_h4]:mb-2 [&_h4]:mt-6 [&_h4]:text-xl [&_h5]:mb-2 [&_h5]:mt-6 [&_h5]:font-semibold [&_h6]:mb-2 [&_h6]:mt-5 [&_h6]:font-semibold [&_p:first-child]:mt-0 [&_p]:my-4 outline-none',
            contentClassName,
          )}
          contentEditable={!readOnly}
          renderListItem={
            // @terra-test-source docs.authoring.editor.render-list-item
            ({ block: b, children: c, level: l, value: v }) => {
              return v === 'number' ? (
                <OrderedListItem block={b} level={l}>
                  {c}
                </OrderedListItem>
              ) : (
                <ul
                  className="list-outside list-disc pl-6 leading-6"
                  data-docs-list-level={l}
                  style={{
                    marginInlineStart: `${Math.max(0, l - 1) * 1.5}rem`,
                  }}
                >
                  <li data-level={l} data-list-item={v}>
                    {c}
                  </li>
                </ul>
              );
            }
          }
          renderAnnotation={
            // @terra-test-source docs.authoring.editor.render-annotation
            ({ children: c, value: v }) => {
              let href: string | undefined;
              if (typeof v.href === 'string' && v.href.trim()) {
                try {
                  href = ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(v.href, 'https://docs.invalid').protocol) ? v.href : undefined;
                } catch {
                  href = undefined;
                }
              }
              return href ? <a href={href}>{c}</a> : <>{c}</>;
            }
          }
          // prettier-ignore
          renderBlock={
                  // @terra-test-source docs.authoring.editor.render-block
                  ({ children: c }) => readOnly ? <div className="contents" data-pt-block>{c}</div> : <>{c}</>
                }
          renderDecorator={
            // @terra-test-source docs.authoring.editor.render-decorator
            ({ children: c, value: v }) => {
              if (v === 'strong') return <strong>{c}</strong>;
              if (v === 'em') return <em>{c}</em>;
              if (v === 'underline') return <u>{c}</u>;
              if (v === 'strike-through') return <s>{c}</s>;
              if (v === INLINE_CODE_MARK) return <code>{c}</code>;
              return <>{c}</>;
            }
          }
          renderStyle={
            // @terra-test-source docs.authoring.editor.render-style
            ({ children: c, schemaType: s }) => renderTextStyle(s.value, c, readOnly)
          }
        />
      ),
      [readOnly, nested, contentClassName],
    ),
  };
  const [nestingErr, setNestingErr] = useState<string | undefined>(undefined);
  const [rejectedChanges, setRejectedChanges] = useState(0);
  return (
    <ErrBoundary name="Content">
      <EditorProvider
        key={`${resetKey ?? ''}:${rejectedChanges}`}
        initialConfig={{
          initialValue: toEditorVal(content, blocks),
          readOnly,
          schemaDefinition: defineSchema({
            styles: [
              { name: 'normal', title: 'Normal' },
              { name: 'h2', title: 'Heading 2' },
              { name: 'h3', title: 'Heading 3' },
              { name: 'h4', title: 'Heading 4' },
              { name: 'h5', title: 'Heading 5' },
              { name: 'h6', title: 'Heading 6' },
              { name: 'blockquote', title: 'Quote' },
            ],
            decorators: [
              { name: 'strong', title: 'Bold' },
              { name: 'em', title: 'Italic' },
              { name: 'underline', title: 'Underline' },
              { name: 'strike-through', title: 'Strikethrough' },
              // Sanity block objects use `code`, so inline-code marks need a separate editor name.
              { name: 'terra-inline-code', title: 'Code' },
            ],
            annotations: [{ name: 'link', fields: [{ name: 'href', type: 'string' }] }],
            lists: [{ name: 'bullet' }, { name: 'number' }],
            blockObjects: [
              ...enabledDocsBlocks(blocks).map(
                // @terra-test-source docs.authoring.editor.schema.enabled-blocks
                (n) => ({
                  name: n,
                  fields: DOCS_BLOCK_FIELDS[n],
                }),
              ),
              { name: 'todoBlock', fields: [{ name: 'source', type: 'object' as const }] },
            ],
            inlineObjects: [
              ...(blocks.inlineMath === false
                ? []
                : [
                    {
                      name: 'math',
                      fields: [
                        { name: 'code', type: 'string' as const },
                        { name: 'inline', type: 'boolean' as const },
                      ],
                    },
                  ]),
              { name: 'todoInline', fields: [{ name: 'source', type: 'object' as const }] },
            ],
          }),
        }}
      >
        {surfaces.nodes}
        {!readOnly && (
          <editorNodeComps.ContentChangeListener
            onChange={
              // @terra-test-source docs.authoring.editor.wrapper.on-change
              (v) => {
                const result = validNesting(v, nested ? 1 : 0);
                if (result !== true) {
                  setNestingErr(result);
                  setRejectedChanges(
                    // @terra-test-source docs.authoring.editor.valid-nesting.rejection-count
                    (count) => count + 1,
                  );
                  return;
                }
                setNestingErr(undefined);
                onChange?.(v);
              }
            }
            toolbar={toolbar}
            actions={toolbarActions}
            attachments={docsAttchs}
            blocks={blocks}
            nested={nested}
          />
        )}
        {nestingErr && <p role="alert">{nestingErr}</p>}
        <BlockContext enabled={!readOnly}>
          <section
            aria-label={readOnly ? (nested ? undefined : 'Content preview') : 'Content editor'}
            className={cn('bg-transparent', nested ? !readOnly && 'my-4' : 'my-6', className)}
            data-content-editor
          >
            <div className={cn('min-h-96', nested && !readOnly && 'min-h-24')}>{surfaces.canvas}</div>
          </section>
        </BlockContext>
      </EditorProvider>
    </ErrBoundary>
  );
}

export { Editor } from './blocks/index.js';

/**
 * Renders the public controlled Docs editor in edit or read-only mode.
 *
 * @param editorOpts Controlled value, rendering mode, and optional block capabilities.
 *
 * @returns The Docs editor surface with the public `.docs` root class.
 */
// @terra-test-source docs.public-docs.render
export function Docs(editorOpts: DocsProps): JSX.Element {
  return (
    <div className={['docs', editorOpts.className].filter(Boolean).join(' ')}>
      {/* @terra-test-source docs.public-docs.load-editor */}
      <ContentEditor
        content={editorOpts.value}
        readOnly={editorOpts.mode === 'view'}
        {...(editorOpts.blocks !== undefined ? { blocks: editorOpts.blocks } : {})}
        {...(editorOpts.mode === 'edit'
          ? {
              // @terra-test-source docs.public-docs.change
              onChange: (val: unknown[]) => editorOpts.onChange(val as DocsValue),
            }
          : {})}
      />
    </div>
  );
}
