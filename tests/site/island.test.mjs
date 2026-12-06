import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

// @terra-test-id docs.site.island.compose
// @terra-test-id docs.site.island.report-error
// @terra-test-id docs.site.island.fallback
// @terra-test-id docs.site.island.reload
test('Docs site island forwards workspace props and exposes a recoverable error fallback', async () => {
  const server = await createServer({
    appType: 'custom',
    configFile: false,
    esbuild: { jsx: 'automatic' },
    server: { middlewareMode: true },
  });

  try {
    const { DocsSiteIsland } = await server.ssrLoadModule(
      '/site/src/components/DocsSiteIsland.tsx',
    );
    const props = { title: 'Docs', nodes: [], trees: [], currentPath: '/guide/' };
    const boundary = DocsSiteIsland({ ...props, searchBase: '/preview/' });

    assert.equal(boundary.type.name, 'ErrorBoundary');
    assert.equal(boundary.props.name, 'Docs site');
    assert.equal(boundary.props.children[0].props.title, props.title);
    assert.equal(boundary.props.children[0].props.currentPath, props.currentPath);
    assert.equal(boundary.props.children[1].props.base, '/preview/');

    const error = new Error('workspace failed');
    const originalError = console.error;
    const reports = [];
    console.error = (...args) => reports.push(args);
    try {
      boundary.props.onError(error, { name: 'Docs site', componentStack: '\n at Workspace' });
    } finally {
      console.error = originalError;
    }
    assert.deepEqual(reports, [['[Docs site]', error, '\n at Workspace']]);

    const fallback = boundary.props.fallback();
    assert.equal(fallback.type, 'main');
    assert.equal(fallback.props.role, 'alert');
    assert.equal(fallback.props['aria-labelledby'], 'docs-site-error-title');
    assert.equal(fallback.props.children[0].props.children, 'Documentation could not load');
    assert.equal(
      fallback.props.children[1].props.children,
      'The Docs interface encountered a rendering error. The rest of this page remains available.',
    );
    assert.equal(fallback.props.children[2].props.children, 'Reload Docs');

    const originalWindow = globalThis.window;
    const reloads = [];
    globalThis.window = { location: { reload: () => reloads.push(true) } };
    try {
      fallback.props.children[2].props.onClick();
    } finally {
      if (originalWindow === undefined) delete globalThis.window;
      else globalThis.window = originalWindow;
    }
    assert.deepEqual(reloads, [true]);
  } finally {
    await server.close();
  }
});
