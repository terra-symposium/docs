/**
 * tests/site/base-build.test.mjs
 * Verifies a real generated Docs site served under a non-root deployment base.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { access, cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const repo = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const base = '/preview/';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.catalog.generated-output
test('built Docs consumer serves its routes, bundles, search index, and copied assets below a non-root base', async () => {
  // Astro stages prerendered assets in the repository's `.astro` directory and
  // renames them into this output. Keep both paths on the same filesystem so
  // that the build does not fail with EXDEV in containerized workspaces.
  const scratch = await mkdtemp(join(repo, '.tmp-terra-docs-preview-'));
  const output = join(scratch, 'site');
  const publicDocs = join(repo, 'dist/public/_docs');
  const savedPublicDocs = join(scratch, 'saved-public-docs');
  let hadPublicDocs = false;
  try {
    try {
      await access(publicDocs);
      hadPublicDocs = true;
      await cp(publicDocs, savedPublicDocs, { recursive: true });
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }

    const build = spawnSync(process.execPath, [join(repo, 'bin/docs.mjs'), 'build', '--base', base, '--out', output], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);

    for (const route of [
      '0-consumer/0-installation/1-component',
      '0-consumer/0-installation/2-storage',
      '0-consumer/0-installation/3-deploy',
      '0-consumer/1-authoring/2-blocks',
      '0-consumer/2-audience-profiles/0-product',
      '0-consumer/2-audience-profiles/1-consumer',
      '0-consumer/2-audience-profiles/3-university',
    ]) {
      const page = await readFile(join(output, route, 'index.html'), 'utf8');
      assert.match(page, /<h1[^>]*>/);
      // Hidden reader routes are intentionally absent from sidebar links but retain their native current path.
      assert.ok(page.includes(`/preview/${route}/`), `${route} retains its mounted current path`);
    }
    const html = await readFile(join(output, '0-consumer/1-authoring/2-blocks/index.html'), 'utf8');
    assert.match(html, /href="\/preview\/0-consumer\/1-authoring\/2-blocks\/"/);
    // Generated examples and JSX-only guidance must also preserve the native deployment base.
    assert.match(html, /src="\/preview\/_docs\/assets\/0-consumer\/1-authoring\/2-blocks\/_formatting\.png"/);
    assert.doesNotMatch(html, /(?:href|src)="\/(?:0-consumer\/|_docs\/assets\/)/);
    assert.doesNotMatch(html, /<span>\{\/\* prettier-ignore \*\/\}<\/span>/);
    assert.doesNotMatch(html, /No generated block guidance is available/);
    assert.match(await readFile(join(output, '0-consumer/2-audience-profiles/1-consumer/index.html'), 'utf8'), /role="tablist"/);
    assert.match(await readFile(join(output, '0-consumer/2-audience-profiles/3-university/index.html'), 'utf8'), /data-docs-node-block=/);

    const reference = await readFile(join(output, '1-developer/1-components/2-blocks/08-images/index.html'), 'utf8');
    assert.match(reference, /href="\/preview\/0-consumer\/1-authoring\/2-blocks\/"/);
    assert.doesNotMatch(reference, /(?:href|src)="\/(?:0-consumer\/|1-developer\/|_docs\/assets\/)/);
    const leaf = await readFile(join(output, '0-consumer/1-authoring/1-leaf/index.html'), 'utf8');
    assert.match(leaf, /href="\/preview\/0-consumer\/1-authoring\/2-blocks\/#diagrams"/);
    assert.doesNotMatch(leaf, /href="[^"]*\/#nodes"/);
    for (const section of ['0-syntax', '1-syntax', '2-blocks']) {
      const alias = await readFile(join(output, 'consumer/1-usage', section, 'embeds-and-custom-blocks/index.html'), 'utf8');
      assert.match(alias, /href="\/preview\/0-consumer\/1-authoring\/2-blocks\/#embeds"/);
      assert.doesNotMatch(alias, /href="[^"]*#embeds-and-custom-blocks"/);
    }
    const quiz = await readFile(join(output, 'quiz-demo/index.html'), 'utf8');
    assert.match(quiz, /href="\/preview\/quiz-demo\/"/);
    assert.doesNotMatch(quiz, /href="\/quiz-demo\/"/);
    const bundlePaths = [...new Set([...html.matchAll(/\/preview\/_astro\/[^"&<> ]+/g)].map((m) => m[0]))];
    assert.ok(
      bundlePaths.some((p) => p.endsWith('.js')),
      'page emits a base-prefixed script',
    );
    assert.ok(
      bundlePaths.some((p) => p.endsWith('.css')),
      'page emits a base-prefixed stylesheet',
    );

    assert.ok(JSON.parse(await readFile(join(output, '_docs/search-index.json'), 'utf8')).some((r) => r.href === '/preview/0-consumer/1-authoring/2-blocks/'));
    const assetPath = '/preview/_docs/assets/0-consumer/1-authoring/2-blocks/_insert-code.png';
    await access(join(output, '_docs/assets/0-consumer/1-authoring/2-blocks/_insert-code.png'));

    const server = createServer(async (req, res) => {
      try {
        const urlPath = new URL(req.url, 'http://localhost').pathname;
        assert.ok(urlPath.startsWith(base));
        let relativePath = decodeURIComponent(urlPath.slice(base.length));
        if (!relativePath || urlPath.endsWith('/')) relativePath = join(relativePath, 'index.html');
        const path = resolve(output, relativePath);
        assert.ok(path.startsWith(`${output}${sep}`) || path === output);
        await readFile(path).then((body) => {
          res.writeHead(200, {
            'content-type': extname(path) === '.html' ? 'text/html' : 'application/octet-stream',
          });
          res.end(body);
        });
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    await new Promise((resListen) => server.listen(0, '127.0.0.1', resListen));
    try {
      const { port } = server.address();
      for (const route of ['/preview/0-consumer/1-authoring/2-blocks/', '/preview/_docs/search-index.json', assetPath, ...bundlePaths]) {
        const res = await globalThis.fetch(`http://127.0.0.1:${port}${route}`);
        assert.equal(res.status, 200, `${route} should be served by the mounted consumer`);
        if (route === assetPath) assert.equal(res.headers.get('content-type'), 'application/octet-stream');
      }
    } finally {
      await new Promise((resClose) => server.close(resClose));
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
