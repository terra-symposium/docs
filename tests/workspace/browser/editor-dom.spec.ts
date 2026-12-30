/**
 * tests/workspace/browser/editor-dom.spec.ts
 * Browser contracts for Docs editor selection, clipboard, and HTML conversion.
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
 * Browser harness window with the actual editor DOM helper module exposed for assertions.
 */
type EditorDomWindow = Window & { __editorDom: typeof import('../../../src/lib/workspace/editor-dom') };

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test.describe('editor DOM helpers', () => {
  // @terra-test-id docs.workspace.editor-dom.document
  // @terra-test-id docs.workspace.editor-dom.get-collapsed-range
  // @terra-test-id docs.workspace.editor-dom.capture-node-path
  // @terra-test-id docs.workspace.editor-dom.capture-linear-offset
  // @terra-test-id docs.workspace.editor-dom.capture-linear-offset
  test('selection helpers report collapsed ranges and stable DOM offsets', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/editor-dom-harness/');
    expect(
      await page.evaluate(() => {
        const api = (window as unknown as EditorDomWindow).__editorDom;
        const root = document.createElement('div');
        root.append(document.createTextNode('one'));
        const span = document.createElement('span');
        span.textContent = 'two';
        span.append(document.createTextNode('!'));
        root.append(span, document.createTextNode('three'));
        document.body.append(root);
        const text = span.firstChild!;
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        const collapsed = document.createRange();
        collapsed.setStart(text, 1);
        collapsed.collapse(true);
        selection.addRange(collapsed);
        // hygiene-ignore single-use -- Observe the collapsed selection before replacing it with an expanded range.
        const collapsedRange = api.getCollapsedRange() === collapsed;
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, 2);
        selection.removeAllRanges();
        selection.addRange(range);
        // hygiene-ignore single-use -- Observe the expanded selection before removing all ranges.
        const expandedIsAbsent = api.getCollapsedRange() === null;
        selection.removeAllRanges();
        return {
          moduleUsesPageDocument: api.document === document,
          collapsedRange,
          expandedIsAbsent,
          nestedPath: api.captureNodePath(root, text),
          rootPath: api.captureNodePath(root, root),
          missingTarget: api.captureNodePath(root, null),
          outsidePath: api.captureNodePath(root, document.createTextNode('outside')),
          textOffset: api.captureLinearOffset(root, text, 1),
          elementOffset: api.captureLinearOffset(root, span, 1),
          clampedOffset: api.captureLinearOffset(root, text, 100),
          missingOffset: api.captureLinearOffset(root, null),
          outsideOffset: api.captureLinearOffset(root, document.createTextNode('outside')),
        };
      }),
    ).toEqual({
      moduleUsesPageDocument: true,
      collapsedRange: true,
      expandedIsAbsent: true,
      nestedPath: [1, 0],
      rootPath: [],
      missingTarget: null,
      outsidePath: null,
      textOffset: 4,
      elementOffset: 7,
      clampedOffset: 6,
      missingOffset: null,
      outsideOffset: null,
    });
  });

  // @terra-test-id docs.workspace.editor-dom.paste-md
  test('paste waits for two animation frames and restores the saved selection', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/editor-dom-harness/');
    const outcome = await page.evaluate(() => {
      // hygiene-ignore single-use -- Capture the original function before installing the test stub so cleanup can restore it exactly.
      const original = window.requestAnimationFrame;
      const frames: FrameRequestCallback[] = [];
      window.requestAnimationFrame = (callback) => {
        frames.push(callback);
        return frames.length;
      };
      const calls: unknown[][] = [];
      (window as unknown as EditorDomWindow).__editorDom.pasteMd((...args: unknown[]) => calls.push(args), '# pasted', { anchorOffset: 2, focusOffset: 5 });
      // hygiene-ignore single-use -- Snapshot callback and frame counts before the first frame is dispatched.
      const before = [frames.length, calls.length];
      frames.shift()!(0);
      // hygiene-ignore single-use -- Snapshot callback and frame counts between the first and second frame.
      const middle = [frames.length, calls.length];
      frames.shift()!(0);
      window.requestAnimationFrame = original;
      return { before, middle, after: calls };
    });
    expect(outcome.before).toEqual([1, 0]);
    expect(outcome.middle).toEqual([1, 0]);
    expect(outcome.after).toEqual([['# pasted', false, { anchorOffset: 2, focusOffset: 5 }]]);
  });

  // @terra-test-id docs.workspace.editor-dom.code-view
  test('focused code blocks expose their CodeMirror view and other focus returns null', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/editor-dom-harness/');
    const vals = await page.evaluate(() => {
      const api = (window as unknown as EditorDomWindow).__editorDom;
      const codeBlock = document.createElement('div');
      codeBlock.className = 'code-block';
      codeBlock.dataset.docsCodeEditor = 'true';
      const editor = document.createElement('div');
      editor.className = 'cm-editor';
      const input = document.createElement('textarea');
      editor.append(input);
      codeBlock.append(editor);
      document.body.append(codeBlock);
      const view = { state: { doc: 'source' } };
      (editor as HTMLElement & { cmView?: { view: unknown } }).cmView = { view };
      input.focus();
      // hygiene-ignore single-use -- Snapshot the focused editor view before moving focus to a different element.
      const found = api.codeViewOf();
      const other = document.createElement('button');
      document.body.append(other);
      other.focus();
      return { found, expected: view, elsewhere: api.codeViewOf() };
    });
    expect(vals.found).toEqual(vals.expected);
    expect(vals.elsewhere).toBeNull();
  });

  // @terra-test-id docs.workspace.editor-dom.html-to-md
  test('HTML conversion preserves supported formatting, tables, images, and leaf separators', XL_VIEWPORT_TEST, async ({ page }) => {
    await page.goto('/editor-dom-harness/');
    const markdown = await page.evaluate(() => {
      return (window as unknown as EditorDomWindow).__editorDom.htmlToMd(
        '<h2>Title</h2><p><strong>Bold</strong> and <em>soft</em><br>next <a href="/ref">link</a></p><blockquote><p>Quote</p></blockquote><ol><li>First</li></ol><pre><code class="language-ts">const x = 1</code></pre><table class="grid"><tr><td data-x="y"><p>Cell</p></td></tr></table><img alt="Diagram" src="/map.png"><p>Start</p><p>|||</p><p>Finish</p>',
      );
    });
    expect(markdown).toContain('## Title');
    expect(markdown).toContain('**Bold** and _soft_\nnext [link](/ref)');
    expect(markdown).toContain('> \nQuote');
    expect(markdown).toContain('1. First');
    expect(markdown).toContain('```ts\nconst x = 1\n```');
    expect(markdown).toContain('<table class="grid">');
    expect(markdown).toContain('<td data-x="y">\nCell\n</td>');
    expect(markdown).toContain('![Diagram](/map.png)');
    expect(markdown).toContain('\n\n|||\n\n');
  });
});
