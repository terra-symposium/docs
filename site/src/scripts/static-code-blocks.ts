/**
 * site/src/scripts/static-code-blocks.ts
 * Static enhancement for authored code blocks.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { StaticCodeBlock } from '../components/StaticCodeBlock.js';

/**
 * Replaces authored Markdown fences with the shared Styling code block component.
 *
 * @param root - Document subtree whose code blocks need enhancement.
 *
 * @return Nothing; matching code blocks are enhanced in place.
 */
// @terra-test-source docs.site.static-code.enhance
export function enhanceStaticCodeBlocks(root: ParentNode = document): void {
  for (const pre of root.querySelectorAll<HTMLPreElement>('.copy pre.astro-code:not([data-docs-code-enhanced])')) {
    const lang = pre.dataset.language || pre.querySelector('code')?.className.match(/language-([\w-]+)/)?.[1] || 'text';
    const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
    const mount = document.createElement('div');
    pre.replaceWith(mount);
    createRoot(mount).render(createElement(StaticCodeBlock, { code, language: lang }));
  }
}

/**
 * Activates an authored Markdown tab and its associated panel without a React island.
 *
 * @param trigger - Tab selected by the reader.
 */
// @terra-test-source docs.site.static-tabs.activate
function activateStaticTab(trigger: HTMLButtonElement): void {
  const tablist = trigger.closest('[role="tablist"]');
  if (!tablist) return;
  for (const tab of tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
    const selected = tab === trigger;
    tab.setAttribute('aria-selected', String(selected));
    tab.setAttribute('tabindex', selected ? '0' : '-1');
    tab.dataset.state = selected ? 'active' : 'inactive';
    const panelId = tab.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) continue;
    panel.hidden = !selected;
    panel.setAttribute('data-state', selected ? 'active' : 'inactive');
  }
}

document.addEventListener(
  'click',
  // @terra-test-source docs.site.static-tabs.click
  (event) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLButtonElement>('[role="tab"]');
    if (trigger) activateStaticTab(trigger);
  },
);

document.addEventListener(
  'keydown',
  // @terra-test-source docs.site.static-tabs.keydown
  (event) => {
    if (!(event.target instanceof HTMLButtonElement) || event.target.getAttribute('role') !== 'tab') return;
    const tablist = event.target.closest('[role="tablist"]');
    if (!tablist) return;
    const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const current = tabs.indexOf(event.target);
    const nextIndex =
      event.key === 'ArrowRight'
        ? (current + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (current - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : -1;
    if (nextIndex < 0 || !tabs[nextIndex]) return;
    event.preventDefault();
    tabs[nextIndex].focus();
    activateStaticTab(tabs[nextIndex]);
  },
);

enhanceStaticCodeBlocks();
new MutationObserver(
  // @terra-test-source docs.site.static-code.observe
  () => enhanceStaticCodeBlocks(),
).observe(document.body, {
  childList: true,
  subtree: true,
});
