/**
 * site/src/scripts/static-code-blocks.ts
 * Static enhancement for authored code blocks.
 */

/**
 * Enhances authored Markdown fences with the copy controls used by Docs code blocks.
 *
 * @param root - Document subtree whose code blocks need copy controls.
 *
 * @return Nothing; matching code blocks are enhanced in place.
 */
export function enhanceStaticCodeBlocks(root: ParentNode = document): void {
  for (const pre of root.querySelectorAll<HTMLPreElement>(
    '.copy pre.astro-code:not([data-docs-code-enhanced])',
  )) {
    pre.dataset.docsCodeEnhanced = 'true';
    const lang =
      pre.dataset.language ||
      pre.querySelector('code')?.className.match(/language-([\w-]+)/)?.[1] ||
      'text';
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block';
    const header = document.createElement('div');
    header.className = 'code-header';
    const label = document.createElement('span');
    label.className = 'code-language';
    label.textContent = lang;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy';
    copy.setAttribute('aria-label', `Copy ${lang} code`);
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(
          pre.querySelector('code')?.textContent ?? pre.textContent ?? '',
        );
        copy.textContent = 'Copied';
        window.setTimeout(() => {
          copy.textContent = 'Copy';
        }, 2000);
      } catch {
        copy.textContent = 'Copy failed';
        window.setTimeout(() => {
          copy.textContent = 'Copy';
        }, 2000);
      }
    });
    header.append(label, copy);
    pre.replaceWith(wrapper);
    wrapper.append(header, pre);
  }
}

enhanceStaticCodeBlocks();
new MutationObserver(() => enhanceStaticCodeBlocks()).observe(document.body, {
  childList: true,
  subtree: true,
});
