/**
 * tests/workspace/navigation.test.mjs
 */

import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import { DocsNavigation } from '../../dist/lib/components/workspace/navigation.js';
import { navigateDocs } from '../../dist/lib/lib/workspace/navigation.js';
import {
  $transition,
  clearTransition,
  transitionStore,
} from '../../dist/lib/lib/workspace/state.js';

// @terra-test-id docs.workspace.navigation-component.path-key
// @terra-test-id docs.workspace.navigation-component.active-path
// @terra-test-id docs.workspace.navigation-component.render
test('DocsNavigation renders nested labels and marks only the matching page across query and fragment changes', () => {
  const html = renderToStaticMarkup(
    createElement(DocsNavigation, {
      currentPath: '/guide/child/?search=ignored#section',
      nodes: [
        {
          title: 'Guide',
          href: '/guide/',
          children: [
            { title: 'Current page', href: 'https://docs.example/guide/child?mode=edit#top' },
            {
              title: 'Resources',
              children: [{ title: 'Reference', href: '/guide/reference' }],
            },
          ],
        },
      ],
    }),
  );

  assert.match(
    html,
    /<nav class="text-sm leading-6" aria-label="Documentation" style="--docs-accent:rgb\(/,
  );
  assert.match(html, /<a[^>]*href="\/guide\/">Guide<\/a>/);
  assert.match(html, /<span class="[^"]+">Resources<\/span>/);
  assert.match(
    html,
    /<a[^>]*href="https:\/\/docs\.example\/guide\/child\?mode=edit#top" aria-current="page">Current page<\/a>/,
  );
  assert.doesNotMatch(html, /aria-current="page"[^>]*>Guide/);
  assert.match(html, /<ul class="m-0 list-none p-0">.*<ul class="m-0 list-none pl-4">/);
});

// @terra-test-id docs.workspace.navigation.query-mode
test('navigateDocs preserves unrelated query state and publishes the resolved local route', () => {
  const events = [];
  const timers = [];
  let currentHref = 'https://docs.example/current/?theme=dark&mode=edit&search=old';
  const originalGlobals = [
    [globalThis, 'window', Object.getOwnPropertyDescriptor(globalThis, 'window')],
    [globalThis, 'document', Object.getOwnPropertyDescriptor(globalThis, 'document')],
    [globalThis, 'CustomEvent', Object.getOwnPropertyDescriptor(globalThis, 'CustomEvent')],
    [globalThis, 'setTimeout', Object.getOwnPropertyDescriptor(globalThis, 'setTimeout')],
  ];
  const replace = (target, key, value) =>
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
  const restore = (target, key, descriptor) => {
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else delete target[key];
  };
  replace(globalThis, 'window', {
    get location() {
      return { origin: 'https://docs.example', href: currentHref };
    },
    history: {
      pushState(state, title, url) {
        events.push({ type: 'history', state, title, url });
        currentHref = String(url);
      },
    },
  });
  replace(globalThis, 'document', {
    dispatchEvent(event) {
      events.push({ type: 'event', event });
    },
  });
  replace(
    globalThis,
    'CustomEvent',
    class {
      constructor(type, init) {
        this.type = type;
        this.detail = init.detail;
      }
    },
  );
  replace(globalThis, 'setTimeout', (callback, delay) => {
    timers.push({ callback, delay });
  });

  try {
    navigateDocs({ href: '/guide/?search=new#setup', mode: 'attachments' });

    const expected = 'https://docs.example/guide/?search=new&theme=dark&mode=attachments#setup';
    assert.equal(currentHref, expected);
    assert.deepEqual(events[0], { type: 'history', state: null, title: '', url: expected });
    assert.equal(events[1].type, 'event');
    assert.equal(events[1].event.type, 'docs:navigate');
    assert.deepEqual(events[1].event.detail, {
      url: '/guide/?search=new&theme=dark&mode=attachments',
      pathname: '/guide/?search=new&theme=dark&mode=attachments',
    });
    assert.equal(transitionStore.transition, 'local');
    assert.equal($transition.get(), true);
    assert.equal(timers.length, 1);
    assert.equal(timers[0].delay, 1000);

    // Target-route state wins over the current page's value for the same key.
    navigateDocs({ href: '/guide/?theme=light', mode: 'view' });
    const targetQuery = 'https://docs.example/guide/?theme=light&search=new';
    assert.equal(currentHref, targetQuery);
    assert.equal(events[2].url, targetQuery);
    assert.equal(events[3].event.detail.url, '/guide/?theme=light&search=new');
    assert.equal(timers.length, 2);

    timers[0].callback();
    timers[1].callback();
    assert.equal(transitionStore.transition, 'idle');
    assert.equal($transition.get(), false);
  } finally {
    clearTransition();
    for (const [target, key, descriptor] of originalGlobals) restore(target, key, descriptor);
  }
});

// @terra-test-id docs.workspace.navigation.view-mode
test('navigateDocs removes a target mode when returning to view', () => {
  const pushed = [];
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalEvent = Object.getOwnPropertyDescriptor(globalThis, 'CustomEvent');
  const originalTimer = Object.getOwnPropertyDescriptor(globalThis, 'setTimeout');
  const replace = (target, key, value) =>
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
  const restore = (target, key, descriptor) => {
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else delete target[key];
  };
  replace(globalThis, 'window', {
    location: { origin: 'https://docs.example', href: 'https://docs.example/current/?panel=files' },
    history: { pushState: (_state, _title, url) => pushed.push(String(url)) },
  });
  replace(globalThis, 'document', { dispatchEvent: () => {} });
  replace(globalThis, 'CustomEvent', class {});
  replace(globalThis, 'setTimeout', () => 0);

  try {
    navigateDocs({ href: '/guide/?mode=edit', mode: 'view' });
    assert.deepEqual(pushed, ['https://docs.example/guide/?panel=files']);
  } finally {
    clearTransition();
    restore(globalThis, 'window', originalWindow);
    restore(globalThis, 'document', originalDocument);
    restore(globalThis, 'CustomEvent', originalEvent);
    restore(globalThis, 'setTimeout', originalTimer);
  }
});

// @terra-test-id docs.workspace.navigation.invalid-href
test('navigateDocs marks transitions local for browser-normalized routes', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin: 'https://docs.example' } },
  });
  clearTransition();

  try {
    assert.throws(() => navigateDocs({ href: 'http://[', mode: 'edit' }), TypeError);
    assert.equal(transitionStore.transition, 'local');
    assert.equal($transition.get(), true);
  } finally {
    clearTransition();
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
  }
});
