import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { access, cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import test from 'node:test';

const repo = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const base = '/preview/';

// @terra-test-id docs.site.catalog.generated-output
test('built Docs consumer serves its routes, bundles, search index, and copied assets below a non-root base', async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'terra-docs-preview-'));
  const output = join(scratch, 'site');
  const publicDocs = join(repo, 'dist/public/_docs');
  const savedPublicDocs = join(scratch, 'saved-public-docs');
  let hadPublicDocs = false;
  try {
    try {
      await access(publicDocs);
      hadPublicDocs = true;
      await cp(publicDocs, savedPublicDocs, { recursive: true });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const build = spawnSync(
      process.execPath,
      [join(repo, 'bin/docs.mjs'), 'build', '--base', base, '--out', output],
      { cwd: repo, encoding: 'utf8', timeout: 120_000 },
    );
    assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);

    const indexPath = join(output, '0-consumer/1-authoring/2-blocks/index.html');
    const html = await readFile(indexPath, 'utf8');
    assert.match(html, /href="\/preview\/0-consumer\/1-authoring\/2-blocks\/"/);
    const bundlePaths = [
      ...new Set([...html.matchAll(/\/preview\/_astro\/[^"&<> ]+/g)].map((match) => match[0])),
    ];
    assert.ok(
      bundlePaths.some((path) => path.endsWith('.js')),
      'page emits a base-prefixed script',
    );
    assert.ok(
      bundlePaths.some((path) => path.endsWith('.css')),
      'page emits a base-prefixed stylesheet',
    );

    const search = JSON.parse(await readFile(join(output, '_docs/search-index.json'), 'utf8'));
    assert.ok(search.some((record) => record.href === '/preview/0-consumer/1-authoring/2-blocks/'));
    const assetPath = '/preview/_docs/assets/0-consumer/1-authoring/2-blocks/_insert-code.png';
    await access(join(output, '_docs/assets/0-consumer/1-authoring/2-blocks/_insert-code.png'));

    const server = createServer(async (request, response) => {
      try {
        const urlPath = new URL(request.url, 'http://localhost').pathname;
        assert.ok(urlPath.startsWith(base));
        let relativePath = decodeURIComponent(urlPath.slice(base.length));
        if (!relativePath || urlPath.endsWith('/')) relativePath = join(relativePath, 'index.html');
        const path = resolve(output, relativePath);
        assert.ok(path.startsWith(`${output}${sep}`) || path === output);
        const body = await readFile(path);
        response.writeHead(200, {
          'content-type': extname(path) === '.html' ? 'text/html' : 'application/octet-stream',
        });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end('Not found');
      }
    });
    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
    try {
      const { port } = server.address();
      for (const route of [
        '/preview/0-consumer/1-authoring/2-blocks/',
        '/preview/_docs/search-index.json',
        assetPath,
        ...bundlePaths,
      ]) {
        const response = await globalThis.fetch(`http://127.0.0.1:${port}${route}`);
        assert.equal(response.status, 200, `${route} should be served by the mounted consumer`);
        if (route === assetPath)
          assert.equal(response.headers.get('content-type'), 'application/octet-stream');
      }
    } finally {
      await new Promise((resolveClose) => server.close(resolveClose));
    }
  } finally {
    if (hadPublicDocs) {
      await rm(publicDocs, { recursive: true, force: true });
      await mkdir(join(repo, 'dist/public'), { recursive: true });
      await cp(savedPublicDocs, publicDocs, { recursive: true });
    } else {
      await rm(publicDocs, { recursive: true, force: true });
    }
    await rm(output, { recursive: true, force: true });
    await rm(scratch, { recursive: true, force: true });
  }
});
