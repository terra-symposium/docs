/**
 * src/components/docs/blocks/code.tsx
 * Docs code block renderer and editor.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEditor } from '@portabletext/editor';
import { $hydrating, $transition } from '../../../lib/workspace/state.js';
import { cn, isDarkMode, logErr } from '../../../lib/runtime/runtime.js';
import {
  copyLineDown,
  copyLineUp,
  cursorLineBoundaryBackward,
  cursorLineBoundaryForward,
  history,
  historyKeymap,
  indentWithTab,
  moveLineDown,
  moveLineUp,
  selectLineBoundaryBackward,
  selectLineBoundaryForward,
  standardKeymap,
} from '@codemirror/commands';
import { drawSelection, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { githubLight } from '@uiw/codemirror-theme-github';
import { htmlToMd } from '../../../lib/workspace/editor-dom.js';
import { indentUnit } from '@codemirror/language';
import { isEndpointVal } from '../../../lib/runtime/shared.js';
import { languages as langs } from '@codemirror/language-data';
import { markdown } from '@codemirror/lang-markdown';
import { mdTableToHtml, stringifyCodeValue } from '../../../lib/runtime/content/markdown.js';
import { oneDark } from '@codemirror/theme-one-dark';
import { useEffect, useRef, useState } from 'react';

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import {
  Button,
  Dialog,
  DialogContent,
  AlertError,
  Label,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@terra-symposium/styling/ui';
import * as HygieneRegex from '../../../lib/regex.mjs';
import { EditorView } from '@codemirror/view';
import { Checkmark, Copy } from '@carbon/icons-react';
import { Compartment, EditorSelection, EditorState } from '@codemirror/state';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../lib/docs/layout-classes.js';

// TYPES
import type {
  BlockTgt,
  DocsBlock,
  PortableTextBlockEditorProps,
  PortableTextBlockRendererProps,
} from '../../../lib/types.js';
import type { JSX } from 'react';
import type { Extension } from '@codemirror/state';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Sanity Portable Text code-block fields used by the docs editor.
 */
type CodeBlockData = DocsBlock<'code'>;


/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/* Code blocks. */
const LANGS = [
  'text',
  'astro',
  'bash',
  'css',
  'html',
  'javascript',
  'json',
  'jsx',
  'math',
  'mdx',
  'shell',
  'typescript',
  'tsx',
  'yaml',
] as const;

const light = [githubLight] satisfies Extension[];
const dark = [oneDark] satisfies Extension[];
const codeSrcCache = new Map<string, Promise<string>>();

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Expands CodeMirror to its measured content height after mount or visibility changes.
 *
 * @param v CodeMirror view whose editor height needs to match its content.
 */
const expand = (v: EditorView | null): void => {
  if (!v) return;
  // Keep the code block editor's measured viewport aligned with its rendered content.
  if ((v as EditorView & { viewState?: { printing: boolean } }).viewState)
    (v as EditorView & { viewState?: { printing: boolean } }).viewState!.printing = true;
  v.requestMeasure({
    read: (v) => Math.ceil(v.contentHeight),
    write: (h, v) => {
      v.dom.style.height = `${h}px`;
      v.scrollDOM.style.height = `${h}px`;
    },
  });
};

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the loading placeholder for deferred Docs content.
 *
 * @param src Optional source URL attached to the placeholder for editor lookup.
 *
 * @return The loading placeholder.
 */
function BlockSkeleton({ source: src }: { source?: string }): JSX.Element {
  return (
    <div
      className="h-24 w-full animate-pulse rounded-sm bg-primary-3"
      data-docs-block-skeleton
      data-docs-code-source={src}
    />
  );
}

/**
 * Resolves the primary language format identifier from a passed string.
 *
 * @param v - The unformatted language identifier.
 *
 * @return The resolved language name string.
 *
 * @remarks Used generally for syntax highlighting assignments.
 */
function langOf(v: string): string {
  return v?.trim().toLowerCase() || 'text';
}

/**
 * Renders a code block as a static preview or an editable CodeMirror surface and relays source changes to the host.
 *
 * @param blockOpts Source text, language, display mode, and optional endpoint or editor controls.
 * @param blockOpts.className Additional classes merged into the outer code surface.
 * @param blockOpts.code Code value shown in the preview or loaded into CodeMirror.
 * @param blockOpts.docsSource Marks code as Markdown-authored Docs source for preview normalization.
 * @param blockOpts.language Language identifier used for syntax highlighting and, when enabled, language selection.
 * @param blockOpts.source Optional endpoint whose response is displayed as received code.
 * @param blockOpts.tone Selects a static preview or the interactive editor layout.
 * @param blockOpts.placeholder Text shown in CodeMirror while the code value is empty.
 * @param blockOpts.expandAll Expands the editor to fit the full code value.
 * @param blockOpts.fullHeight Lets the edit-mode surface fill its available vertical space.
 * @param blockOpts.languageEditable Allows language selection for a local editable block.
 * @param blockOpts.readOnly Prevents typing and edit callbacks while retaining the edit-mode layout.
 * @param blockOpts.onCodeChange Receives each code edit from CodeMirror.
 * @param blockOpts.onCommit Receives the code and language when the editor commits them.
 * @param blockOpts.onLanguageChange Receives the selected language and current code after a language change.
 *
 * @return A syntax-highlighted code preview or a CodeMirror editor with the requested controls.
 *
 * @remarks View mode can resolve source-backed blocks through the host adapter; edit mode never commits without the caller's callback.
 *
 * @docsId code
 * @docsUseWhen Show a short literal or a copyable example that advances the reader's task.
 * @docsConstraint Use inline code for short identifiers and fenced code for examples.
 * @docsConstraint Label fenced blocks with their language.
 * @docsDo Break long chains and arguments across lines when that improves reading.
 * @docsDo Keep explanation in prose rather than making readers infer it from code.
 * @docsDont Do not fence a single short identifier.
 * @docsDont Do not escape every backtick in nested examples; use a longer outer fence.
 * @docsDont Do not add imports for built-in Docs Markdown blocks.
 * @docsDont Do not claim host support without a real endpoint.
 * @docsTip Verify source-backed values in the target host.
 * @docsDo Use a working endpoint for source-backed examples.
 * @docsDont Do not present sample endpoints as working receivers.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-code.png | Docs Insert content menu with Code highlighted
 * @docsInsertionStep Choose + Insert content → Code.
 * @docsInsertionStep Choose the real language and enter the multiline example.
 * @docsInsertionStep Preview and copy the block to confirm the source is useful.
 * @docsSyntax
 * ```mdx
 * Use `onChange` to receive edits:
 *
 * ~~~mdx
 * <Docs mode="edit" value={value} onChange={saveValue} />
 * ~~~
 * ```
 * @docsRenderedExample
 * Use `onChange` to receive edits:
 *
 * ```mdx
 * <Docs mode="edit" value={value} onChange={saveValue} />
 * ```
 */
export function CodeBlock(
  blockOpts:
    | {
        className?: string;
        code?: unknown;
        docsSource?: boolean;
        language: string;
        source?: string;
        tone: 'edit';
        placeholder?: string;
        expandAll?: boolean;
        fullHeight?: boolean;
        languageEditable?: boolean;
        readOnly?: boolean;
        onCodeChange?: (code: string) => void;
        onCommit?: (code: string, lang: string) => void;
        onLanguageChange?: (lang: string, code: string) => void;
      }
    | {
        className?: string;
        code?: unknown;
        docsSource?: boolean;
        language: string;
        source?: string;
        tone: 'view';
        placeholder?: string;
      },
): JSX.Element {
  // STATES
  const src =
    blockOpts.source?.trim() ||
    (typeof blockOpts.code === 'string' && isEndpointVal(blockOpts.code)
      ? blockOpts.code.trim()
      : '');
  const locked = blockOpts.tone === 'view' || blockOpts.readOnly === true;
  const docsSrc = blockOpts.docsSource === true;
  // Keep intentional leading/trailing newlines. Stripping them here causes a
  // controlled Docs editor to undo a CodeMirror Enter transaction on rerender.
  // Portable Text `code.value` is already the authored source. Decoding escape
  // sequences here changes valid code such as `"Hello\\n"` into multiple
  // rendered lines. Only the Docs source serializer needs the legacy unwrapping.
  const code =
    typeof blockOpts.code === 'string' && !blockOpts.docsSource
      ? blockOpts.code
      : stringifyCodeValue(blockOpts.code);
  const viewCode = docsSrc
    ? code.replace(
        /<Code\b([\s\S]*?)>(?:\s*\{`((?:\\.|[^`])*)`\}\s*|\s*([\s\S]*?)\s*)<\/Code>/g,
        (_match, p, e, v) => {
          return `\n<Code${p}>\n${/* prettier-ignore */ e !== undefined ? e.replace(HygieneRegex.REGEX_G_REGEX_11(), '$1').replace(HygieneRegex.REGEX_N_G_REGEX_2(), '\n') : (v || '').trim()}\n</Code>\n`;
        },
      )
    : code;
  const [copied, setCopied] = useState(false);
  const [resCode, setResCode] = useState(() => viewCode);
  const [receivedState, setReceivedState] = useState<'error' | 'loading' | 'received'>(
    src ? 'loading' : 'received',
  );
  const [receivedErr, setReceivedErr] = useState('');

  // REFS
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const theme = useRef(new Compartment());
  /**
   * Uses the rendered Docs theme, which may be scoped below the document root.
   */
  const darkCodeTheme = (): boolean => {
    const colorScheme = host.current ? getComputedStyle(host.current).colorScheme : '';
    return colorScheme === 'dark' || (colorScheme !== 'light' && isDarkMode());
  };
  /**
   * Returns the source code snapshot used to synchronize the editor view.
   *
   * @returns Current code value supplied to the editor.
   */
  const codeVal = (): string => viewCode;
  const codeRef = useRef(resCode);
  const langRef = useRef(langOf(blockOpts.language));
  const chgRef = useRef(blockOpts.tone === 'edit' ? blockOpts.onCodeChange : undefined);
  const cmtRef = useRef(blockOpts.tone === 'edit' ? blockOpts.onCommit : undefined);

  // SYNC REFS
  chgRef.current = blockOpts.tone === 'edit' ? blockOpts.onCodeChange : undefined;
  cmtRef.current = blockOpts.tone === 'edit' ? blockOpts.onCommit : undefined;
  codeRef.current = resCode;
  langRef.current = langOf(blockOpts.language);

  // DERIVED
  const curLang = langOf(blockOpts.language);
  const expAll = 'expandAll' in blockOpts && blockOpts.expandAll === true;
  const fullHeight = blockOpts.tone === 'edit' && blockOpts.fullHeight === true;

  // RENDER HELPERS
  // EFFECTS
  useEffect(() => {
    const n = codeVal();
    if (!src) {
      setResCode(n);
      setReceivedState('received');
      setReceivedErr('');
      return;
    }
    setResCode(n);
    setReceivedState('loading');
    setReceivedErr('');
    let a = true;
    const req =
      codeSrcCache.get(src) ??
      fetch(new URL(src, window.location.origin).toString(), {
        headers: { Accept: 'application/json, text/plain, */*' },
      }).then(async (r) => {
        const text = (await r.text()).trimEnd();
        if (!r.ok) {
          throw new Error(
            (() => {
              try {
                const val = JSON.parse(text) as {
                  error?: unknown;
                };
                return typeof val.error === 'string'
                  ? val.error
                  : `Endpoint request failed: ${r.status}`;
              } catch {
                return text || `Endpoint request failed: ${r.status}`;
              }
            })(),
          );
        }
        return text;
      });
    codeSrcCache.set(src, req);
    if (codeSrcCache.size > 32 && codeSrcCache.keys().next().value !== undefined)
      codeSrcCache.delete(codeSrcCache.keys().next().value as string);
    void req.then(
      (t) => {
        if (!a) return;
        setResCode(t);
        setReceivedState('received');
      },
      (e) => {
        codeSrcCache.delete(src);
        if (!a) return;
        const msg = e instanceof Error ? e.message : 'Unable to receive the API value.';
        logErr('DocsCode', `Failed to receive ${src}`, { message: msg });
        setResCode(n);
        setReceivedErr(msg);
        setReceivedState('error');
      },
    );
    return () => {
      a = false;
    };
  }, [docsSrc, blockOpts.code, blockOpts.source, src]);
  useEffect(() => {
    let a = true;
    let aEnterHandler: ((event: KeyboardEvent) => void) | undefined;
    if (blockOpts.tone === 'edit') $hydrating.set($hydrating.get() + 1);
    const hydration = {
      finished: false,
      fallback: undefined as ReturnType<typeof setTimeout> | undefined,
      release: () => {
        if (hydration.finished) return;
        hydration.finished = true;
        if (hydration.fallback) clearTimeout(hydration.fallback);
        hydration.fallback = undefined;
        if (blockOpts.tone === 'edit') $hydrating.set(Math.max(0, $hydrating.get() - 1));
      },
    };
    hydration.fallback = setTimeout(() => hydration.release(), 3000);
    void (async () => {
      if (!host.current) return;
      const n = host.current;
      let exts: Promise<Extension[]> | Extension[] = (async (): Promise<Extension[]> => {
        const lang = langOf(langRef.current);
        if (lang === 'md' || lang === 'markdown' || lang === 'mdx') return [markdown()];
        const parser = langs.find(
          (e) =>
            e.name.toLowerCase() === lang || e.extensions.some((ext) => ext.toLowerCase() === lang),
        );
        if (!parser) return [];
        try {
          return [await parser.load()];
        } catch {
          return [];
        }
      })();
      exts = await exts;
      if (!a) return;
      view.current?.destroy();
      n.replaceChildren();
      const editorView = new EditorView({
        parent: n,
        state: EditorState.create({
          doc: codeRef.current,
          extensions: [
            theme.current.of(darkCodeTheme() ? dark : light),
            drawSelection(),
            history(),
            lineNumbers(),
            indentUnit.of('\t'),
            EditorState.allowMultipleSelections.of(true),
            ...(blockOpts.placeholder ? [placeholder(blockOpts.placeholder)] : []),
            keymap.of([
              ...standardKeymap,
              ...historyKeymap,
              {
                key: 'Mod-ArrowLeft',
                run: cursorLineBoundaryBackward,
                shift: selectLineBoundaryBackward,
              },
              {
                key: 'Mod-ArrowRight',
                run: cursorLineBoundaryForward,
                shift: selectLineBoundaryForward,
              },
              {
                key: 'Mod-Shift-l',
                run: (view) => {
                  const selectedLines = new Set<number>();
                  for (const range of view.state.selection.ranges) {
                    for (
                      let line = view.state.doc.lineAt(range.from).number;
                      line <=
                      view.state.doc.lineAt(
                        range.empty ? range.to : Math.max(range.to - 1, range.from),
                      ).number;
                      line++
                    )
                      selectedLines.add(line);
                  }
                  if (
                    !selectedLines.size ||
                    (selectedLines.size === 1 &&
                      view.state.selection.ranges.length === 1 &&
                      view.state.selection.main.empty)
                  )
                    return false;
                  view.dispatch({
                    selection: EditorSelection.create(
                      Array.from(selectedLines, (line) =>
                        EditorSelection.cursor(view.state.doc.line(line).to),
                      ),
                    ),
                    scrollIntoView: true,
                    userEvent: 'select',
                  });
                  return true;
                },
              },
              { key: 'Alt-ArrowUp', run: (view) => moveLineUp(view) },
              { key: 'Alt-ArrowDown', run: (view) => moveLineDown(view) },
              { key: 'Shift-Alt-ArrowUp', run: (view) => copyLineUp(view) },
              { key: 'Shift-Alt-ArrowDown', run: (view) => copyLineDown(view) },
              indentWithTab,
            ]),
            ...(locked || src
              ? [EditorState.readOnly.of(true), EditorView.editable.of(false)]
              : []),
            ...(Array.isArray(exts) ? exts : []),
            EditorView.updateListener.of((u) => {
              const lineSet = new Set<number>();
              for (const r of u.state.selection.ranges) {
                for (
                  let n = u.state.doc.lineAt(r.from).number - 1;
                  n <= u.state.doc.lineAt(r.empty ? r.to : Math.max(r.to - 1, r.from)).number - 1;
                  n++
                )
                  lineSet.add(n);
              }
              if (lineSet.size > 1) {
                u.view.dom.setAttribute(
                  'data-docs-multicursor',
                  JSON.stringify({
                    lines: Array.from(lineSet).sort((a, b) => a - b),
                  }),
                );
              } else u.view.dom.removeAttribute('data-docs-multicursor');
              if (!u.docChanged || blockOpts.tone !== 'edit' || src || blockOpts.readOnly) return;
              codeRef.current = u.state.doc.toString();
              chgRef.current?.(codeRef.current);
            }),
            EditorView.domEventHandlers({
              blur: () => {
                if (blockOpts.tone !== 'edit' || blockOpts.readOnly) return;
                cmtRef.current?.(codeRef.current, langRef.current);
              },
              paste: (evt, v) => {
                if (blockOpts.tone !== 'edit' || blockOpts.readOnly) return false;
                if (!evt.clipboardData) return false;
                const html = evt.clipboardData.getData('text/html'),
                  plain = evt.clipboardData.getData('text/plain'),
                  types = Array.from(evt.clipboardData.types ?? []),
                  isVSCode = types.includes('vscode-editor-data');
                if (html && !isVSCode) {
                  const md = htmlToMd(html);
                  if (md && md !== plain) {
                    evt.preventDefault();
                    v.dispatch({
                      changes: {
                        from: v.state.selection.main.from,
                        to: v.state.selection.main.to,
                        insert: md,
                      },
                      selection: {
                        anchor: v.state.selection.main.from + md.length,
                      },
                      scrollIntoView: true,
                    });
                    return true;
                  }
                }
                if (plain) {
                  let transformed = plain,
                    changed = false;
                  if (transformed.includes('/`/`/`')) {
                    transformed = transformed.replaceAll('/`/`/`', '```');
                    changed = true;
                  }
                  if (transformed.includes('&grave;')) {
                    transformed = transformed.replaceAll('&grave;', '&amp;grave;');
                    changed = true;
                  }
                  const table = mdTableToHtml(transformed);
                  if (table) {
                    transformed = table;
                    changed = true;
                  }
                  if (changed) {
                    evt.preventDefault();
                    v.dispatch({
                      changes: {
                        from: v.state.selection.main.from,
                        to: v.state.selection.main.to,
                        insert: transformed,
                      },
                      selection: {
                        anchor: v.state.selection.main.from + transformed.length,
                      },
                      scrollIntoView: true,
                    });
                    return true;
                  }
                }
                return false;
              },
            }),
          ],
        }),
      });
      /**
       * Inserts a newline directly into CodeMirror when Enter is pressed in editable code.
       *
       * @param e Keyboard event from the active code editor.
       *
       * @returns No value; ignored keys pass through to CodeMirror's normal handlers.
       */
      const onCodeEnter = (e: KeyboardEvent): void => {
        if (e.key !== 'Enter' || blockOpts.tone !== 'edit' || blockOpts.readOnly || src) return;
        const aView = view.current;
        if (!aView) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const { from, to } = aView.state.selection.main;
        aView.dispatch({
          changes: { from, to, insert: '\n' },
          selection: { anchor: from + 1 },
          scrollIntoView: true,
          userEvent: 'input.type',
        });
      };
      aEnterHandler = onCodeEnter;
      editorView.contentDOM.addEventListener('keydown', onCodeEnter, true);
      view.current = editorView;
      (editorView.dom as HTMLDivElement & { cmView?: { view: EditorView } }).cmView = {
        view: editorView,
      };
      if (expAll) {
        expand(view.current);
        queueMicrotask(() => {
          expand(view.current);
        });
        requestAnimationFrame(() => {
          expand(view.current);
          view.current?.requestMeasure();
          setTimeout(() => {
            expand(view.current);
            view.current?.requestMeasure();
          }, 250);
        });
      } else requestAnimationFrame(() => view.current?.requestMeasure());
      if (document.fonts) {
        try {
          await document.fonts.ready;
        } catch {
          // Font readiness is an optional measurement optimization.
        }
      }
      if (a) view.current?.requestMeasure();
      hydration.release();
    })();
    return () => {
      a = false;
      hydration.release();
      if (view.current) {
        if (aEnterHandler)
          view.current.contentDOM.removeEventListener('keydown', aEnterHandler, true);
        delete (
          view.current.dom as HTMLDivElement & {
            cmView?: {
              view: EditorView;
            };
          }
        ).cmView;
      }
      view.current?.destroy();
      view.current = null;
    };
  }, [expAll, locked, blockOpts.language, blockOpts.tone, src]);
  useEffect(() => {
    return $transition.listen((i) => {
      if (!i && view.current)
        requestAnimationFrame(() => {
          if (expAll) expand(view.current);
          view.current?.requestMeasure();
          setTimeout(() => {
            if (expAll) expand(view.current);
            view.current?.requestMeasure();
          }, 250);
        });
    });
  }, [expAll]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    /**
     * Applies the active system theme to the mounted CodeMirror editor.
     */
    const sync = (): void => {
      if (!view.current) return;
      view.current.dispatch({
        effects: theme.current.reconfigure(darkCodeTheme() ? dark : light),
      });
    };
    sync();
    m.addEventListener('change', sync);
    return () => {
      m.removeEventListener('change', sync);
    };
  }, []);
  useEffect(() => {
    const n = codeVal();
    if (!view.current || view.current?.state.doc.toString() === n) return;
    view.current.dispatch({
      changes: { from: 0, to: view.current.state.doc.length, insert: n },
    });
    codeRef.current = n;
    if (expAll) expand(view.current);
    view.current.requestMeasure();
  }, [expAll, blockOpts.code]);
  useEffect(() => {
    if (!src || !view.current || view.current?.state.doc.toString() === resCode) return;
    view.current.dispatch({
      changes: { from: 0, to: view.current.state.doc.length, insert: resCode },
    });
    codeRef.current = resCode;
    if (expAll) expand(view.current);
    view.current.requestMeasure();
  }, [expAll, resCode, src]);
  useEffect(() => {
    if (!host.current || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const obs = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => view.current?.requestMeasure());
    });
    obs.observe(host.current);
    return () => {
      cancelAnimationFrame(frame);
      obs.disconnect();
    };
  }, []);

  // RENDER
  return (
    <ErrBoundary name="CodeBlock">
      <div
        className={cn(
          'code-block relative m-0 flow-root w-full max-w-full overflow-hidden rounded-sm border border-primary-6 bg-primary-1',
          '[&_.cm-editor]:!h-auto [&_.cm-editor]:!max-h-none [&_.cm-editor]:!bg-primary-1',
          '[&_.cm-scroller]:!h-auto [&_.cm-scroller]:!max-h-none [&_.cm-scroller]:overflow-x-auto [&_.cm-scroller]:overflow-y-hidden',
          '[&_.cm-scroller]:!text-[13px] [&_.cm-scroller]:!leading-[16px]',
          '[&_.cm-content]:!my-0 [&_.cm-content]:!min-h-0 [&_.cm-content]:whitespace-pre [&_.cm-content]:break-normal',
          '[&_.cm-line]:!min-h-[16px]',
          '[&_.cm-gutters]:!border-r [&_.cm-gutters]:!border-r-primary-6 [&_.cm-gutters]:!bg-primary-1 [&_.cm-gutters]:!text-primary-10',
          '[&_.cm-gutterElement]:!font-mono [&_.cm-gutterElement]:!text-[13px] [&_.cm-gutterElement]:!tabular-nums',
          fullHeight &&
            'flex min-h-[50vh] flex-col [&_.cm-editor]:!min-h-[calc(50vh-1.75rem)] [&_.cm-scroller]:!min-h-[calc(50vh-1.75rem)]',
          'transition-all duration-200',
          blockOpts.className,
        )}
        data-docs-code-block={blockOpts.tone}
        data-docs-code-editor
        data-docs-code-source={src || 'local'}
        contentEditable={blockOpts.tone === 'edit' ? false : undefined}
        suppressContentEditableWarning
      >
        <div className="code-header flex items-center justify-between gap-2 border-b border-primary-6 bg-primary-2 px-2 py-px">
          {blockOpts.tone === 'view' ||
          !(blockOpts.tone === 'edit' ? blockOpts.languageEditable !== false && !src : false) ? (
            <p className="!my-0 text-xs font-medium text-primary-11">{langOf(curLang)}</p>
          ) : (
            <Select
              size="xs"
              value={curLang}
              onValueChange={(v) => {
                langRef.current = langOf(v);
                blockOpts.onLanguageChange?.(langRef.current, codeRef.current);
              }}
            >
              <SelectTrigger aria-label="Select code language">
                <span aria-label={curLang}>{langOf(curLang)}</span>
              </SelectTrigger>
              <SelectContent align="start">
                {(LANGS.includes(langOf(blockOpts.language) as (typeof LANGS)[number])
                  ? LANGS
                  : [...LANGS, langOf(blockOpts.language)]
                ).map((v) => (
                  <SelectItem key={v} value={v}>
                    {langOf(v)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            variant="outline"
            size="xs"
            className="aspect-square size-6"
            aria-label={copied ? 'Copied' : 'Copy'}
            title={copied ? 'Copied' : 'Copy'}
            onClick={() => {
              void navigator.clipboard.writeText(resCode).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1200);
              });
            }}
          >
            {copied ? <Checkmark aria-hidden="true" /> : <Copy aria-hidden="true" />}
          </Button>
        </div>
        <div
          {...(!src && { ref: host })}
          className={cn(
            'code-body w-full max-w-full overflow-x-auto overflow-y-hidden text-inherit',
            fullHeight && 'min-h-0 flex-1',
          )}
        >
          {src ? (
            <div
              className="min-w-0 max-w-full"
              data-docs-code-source={src}
              data-state={receivedState}
            >
              <div hidden={receivedState !== 'loading'} className="p-3">
                <BlockSkeleton source={src} />
              </div>
              <div hidden={receivedState !== 'error'}>
                <AlertError title="API value unavailable" description={receivedErr} />
              </div>
              <div
                ref={host}
                hidden={receivedState !== 'received'}
                className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
                data-docs-code-received
                data-docs-code-source={src}
                data-state={receivedState}
              />
            </div>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden">
              {blockOpts.tone === 'view' ? (
                <div
                  className="code-fallback m-0 flex max-w-full flex-col overflow-x-auto overflow-y-hidden bg-transparent p-0 text-sm leading-6"
                  data-docs-code-fb="true"
                >
                  {(blockOpts.tone === 'view'
                    ? resCode.replace(HygieneRegex.REGEX_R_N_G_REGEX(), '\n').split('\n')
                    : []
                  ).map((l, i) => (
                    <div key={i} className="code-line flex min-w-full text-sm leading-6">
                      <div className="min-w-10 shrink-0 select-none border-r border-primary-6 px-2 text-right font-mono tabular-nums leading-6 text-primary-10">
                        {i + 1}
                      </div>
                      <span className="block whitespace-pre px-1 leading-6 text-inherit">
                        {l || ' '}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="code-fallback m-0 max-w-full overflow-x-auto overflow-y-hidden whitespace-pre bg-transparent p-0 text-inherit"
                  data-docs-code-fb="true"
                >
                  {resCode}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ErrBoundary>
  );
}

Object.assign(BlockSkeleton, { displayName: 'DocsCodeBlockSkeleton' });


/**
 * Renders a Docs code block from its authored block.
 *
 * @param block Authored code block containing source text, language, and optional endpoint.
 *
 * @return The authored code block and its preview.
 */
function Code({ block }: { block: CodeBlockData }): JSX.Element {
  return (
    <ErrBoundary name="Code">
      <CodeBlock
        code={typeof block.value === 'string' ? block.value : ''}
        language={block.language ?? 'text'}
        {...(block.source !== undefined ? { source: block.source } : {})}
        tone="view"
      />
    </ErrBoundary>
  );
}

/**
 * Adapts Portable Text's block-object contract to the code renderer.
 *
 * @param attrs DOM attributes supplied by the Portable Text renderer.
 * @param children Nested editor content associated with the code block.
 * @param node Code block fields used by either the static preview or editor.
 * @param path Portable Text path targeted by code and language edits.
 * @param readOnly Selects the static code preview when editing is disabled.
 *
 * @return The code block renderer in editable or read-only mode.
 */
export function renderCode({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<CodeBlockData>): JSX.Element {
  return readOnly ? (
    <Code block={node} />
  ) : (
    <CodeEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

/**
 * Connects the code block's local controls to its Portable Text state.
 *
 * @param attrs DOM attributes supplied by the Portable Text editor.
 * @param children Nested editor content rendered after the CodeMirror surface.
 * @param node Code block whose source, language, and endpoint are being edited.
 * @param path Portable Text path targeted by code updates.
 *
 * @return The editable code block controls.
 */
function CodeEditor({
  attributes: attrs,
  children,
  node,
  path,
}: PortableTextBlockEditorProps<CodeBlockData>): JSX.Element {
  const editor = useEditor();
  const code = node;
  const [endpoint, setEndpoint] = useState(code.source ?? '');
  const [endpointDialog, setEndpointDialog] = useState<'change' | 'receive' | null>(null);
  const boundary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!boundary.current) return;
    /**
     * Stops code-editor input and focus events from triggering the parent Portable Text editor.
     *
     * @param e DOM event originating within the code editor boundary.
     *
     * @returns No value; the event is stopped before reaching the parent editor.
     */
    const stop = (e: Event): void => e.stopPropagation();
    const es = [
      'beforeinput',
      'input',
      'keydown',
      'keyup',
      'paste',
      'copy',
      'cut',
      'focusin',
      'focusout',
      'pointerdown',
      'pointerup',
    ];
    const el = boundary.current;
    for (const e of es) el.addEventListener(e, stop);
    return () => {
      for (const e of es) el.removeEventListener(e, stop);
    };
  }, [code.source]);
  useEffect(() => {
    if (!boundary.current) return;
    const block = boundary.current as BlockTgt;
    block.__blockActions = code.source
      ? [
          {
            text: 'Change API endpoint',
            onSelect: () => setEndpointDialog('change'),
          },
          {
            text: 'Convert to local definition',
            onSelect: () => {
              const received = boundary.current?.querySelector<HTMLElement>(
                '[data-docs-code-received][data-state="received"]',
              );
              if (!received) return;
              const localCode = { ...code };
              delete localCode.source;
              editor.send({
                type: 'set',
                at: path,
                value: {
                  ...localCode,
                  language: code.language ?? 'json',
                  value: received.textContent ?? '',
                },
              });
            },
          },
        ]
      : [
          {
            text: 'Convert to received value',
            onSelect: () => setEndpointDialog('receive'),
          },
        ];
    return () => {
      delete block.__blockActions;
    };
  }, [code.language, code.source, editor, path]);
  useEffect(() => setEndpoint(code.source ?? ''), [code.source]);
  /**
   * Writes the edited code and language while preserving the current API endpoint.
   *
   * @param val New code text produced by the block editor.
   * @param lang Language label selected for syntax highlighting.
   *
   * @returns No value; sends the changed block fields to the Portable Text editor.
   */
  const update = (val: string, lang = code.language ?? 'text'): void =>
    editor.send({
      type: 'block.set',
      at: path,
      props: { language: lang, source: code.source, value: val },
    });
  return (
    <ErrBoundary name="CodeBlock">
      <>
        <div
          {...attrs}
          ref={boundary}
          contentEditable={false}
          data-block="code"
          data-docs-editor-block="code"
        >
          <CodeBlock
            code={typeof code.value === 'string' ? code.value : ''}
            expandAll
            language={code.language ?? 'text'}
            {...(code.source !== undefined ? { source: code.source } : {})}
            tone="edit"
            onCodeChange={(v) => update(v)}
            onCommit={(v, l) => update(v, l)}
            onLanguageChange={(l, v) => update(v, l)}
          />
          {children}
        </div>
        <Dialog open={endpointDialog !== null} onOpenChange={(o) => !o && setEndpointDialog(null)}>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>
                {endpointDialog === 'receive' ? 'Convert to received value' : 'Change API endpoint'}
              </DialogTitle>
            </DialogHeader>
            <Label htmlFor="docs-code-endpoint">API endpoint</Label>
            <Input
              id="docs-code-endpoint"
              value={endpoint}
              onChange={(e) => setEndpoint(e.currentTarget.value)}
            />
            <div className={DOCS_LAYOUT_CLASSES.dialogActions}>
              <Button variant="outline" onClick={() => setEndpointDialog(null)}>
                Cancel
              </Button>
              <Button
                disabled={!endpoint.trim()}
                onClick={() => {
                  const src = endpoint.trim();
                  if (!src) return;
                  editor.send({
                    type: 'set',
                    at: path,
                    value: {
                      ...code,
                      language: code.language ?? 'json',
                      source: src,
                      value: code.value ?? '',
                    },
                  });
                  setEndpointDialog(null);
                }}
              >
                {endpointDialog === 'receive' ? 'Receive value' : 'Change API endpoint'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    </ErrBoundary>
  );
}

Object.assign(Code, { displayName: 'DocsCodePreview' });
Object.assign(renderCode, { displayName: 'DocsCodeRenderer' });
Object.assign(CodeEditor, { displayName: 'DocsCodeEditor' });
