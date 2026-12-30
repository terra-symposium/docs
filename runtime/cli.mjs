#!/usr/bin/env node

/**
 * runtime/cli.mjs
 * Runs or builds the configured Docs instance with its Vite client and server-side handlers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createServer as createHttpServer } from 'node:http';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build, createServer } from 'vite';
import { handleAuthRequest, handleDocsRequest } from './server.mjs';
import { mergeHostedDocsAuthSettings } from '@terra-symposium/auth/docs/hosted-policy';

const runtimeDir = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
/**
 * Reads a named command-line option and falls back when it was omitted.
 *
 * @param name Long command-line option to look up.
 * @param fallback Default value when the option was not supplied.
 *
 * @returns The selected argument value or its default.
 */
const opt = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
let cfg = JSON.parse(await readFile(resolve(opt('--config', 'docs.json')), 'utf8'));
try {
  const manifest = JSON.parse(await readFile(resolve(process.cwd(), 'package.json'), 'utf8'));
  cfg = mergeHostedDocsAuthSettings(cfg, manifest.docs);
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
const schema = await readFile(resolve(runtimeDir, 'schema.sql'), 'utf8');
const cfgSrc = { config: cfg, schema };
const genRuntimeRoot = resolve(process.cwd(), '.netlify/docs-runtime');
/**
 * Copies the runtime, compiled library and shared regex dependency into the generated Netlify function bundle, then writes the instance configuration and schema.
 */
async function prepareNetlifyFns() {
  await mkdir(resolve(genRuntimeRoot, 'dist'), { recursive: true });
  await cp(resolve(runtimeDir, '../dist/lib'), resolve(genRuntimeRoot, 'dist/lib'), { recursive: true, force: true });
  await cp(runtimeDir, resolve(genRuntimeRoot, 'runtime'), { recursive: true, force: true });
  await mkdir(resolve(genRuntimeRoot, 'src/lib'), { recursive: true });
  await cp(resolve(runtimeDir, '../src/lib/regex.mjs'), resolve(genRuntimeRoot, 'src/lib/regex.mjs'), { force: true });
  await rm(resolve(genRuntimeRoot, 'runtime/netlify/instance.mjs'), { force: true });
  await writeFile(resolve(genRuntimeRoot, 'runtime/instance.mjs'), `export const config = ${JSON.stringify(cfg)};\nexport const schema = ${JSON.stringify(schema)};\n`);
}
const viteOpts = {
  configFile: resolve(runtimeDir, 'vite.config.mjs'),
  root: resolve(runtimeDir, 'client'),
  define: { __DOCS_CONFIG__: JSON.stringify(cfg) },
};

if ((args.find((a) => !a.startsWith('--')) || 'dev') === 'build') {
  await build({ ...viteOpts, build: { outDir: resolve(process.cwd(), opt('--out', 'dist')), emptyOutDir: true } });
  await prepareNetlifyFns();
  process.exit(0);
}

await prepareNetlifyFns();
const vite = await createServer({
  ...viteOpts,
  server: {
    middlewareMode: true,
    hmr: { server: undefined },
    fs: { allow: [process.cwd(), resolve(runtimeDir, '..'), resolve(runtimeDir, '../../styling')] },
    watch: { ignored: ['**/data/**'] },
  },
  appType: 'spa',
});
const host = opt('--host', '127.0.0.1');
const port = Number(opt('--port', String(cfg.port ?? 3000)));
const server = createHttpServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers(req.headers);
      const fnsProxyUrl = process.env.DOCS_FUNCTIONS_PROXY_URL;
      if (fnsProxyUrl) {
        headers.delete('host');
        headers.delete('content-length');
        const proxied = await fetch(new URL(`${url.pathname}${url.search}`, fnsProxyUrl), {
          method: req.method,
          headers,
          ...(body && !['GET', 'HEAD'].includes(req.method || 'GET') ? { body } : {}),
        });
        const resHeaders = Object.fromEntries(proxied.headers);
        const cookies = proxied.headers.getSetCookie();
        if (cookies.length) resHeaders['set-cookie'] = cookies;
        res.writeHead(proxied.status, resHeaders);
        res.end(Buffer.from(await proxied.arrayBuffer()));
        return;
      }
      const webReq = new Request(url, { method: req.method, headers, ...(body && !['GET', 'HEAD'].includes(req.method || 'GET') ? { body } : {}) });
      const result = url.pathname.startsWith('/api/auth/') ? await handleAuthRequest(webReq, cfgSrc) : await handleDocsRequest(webReq, cfgSrc);
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    vite.middlewares(req, res, (err) => {
      if (err) vite.ssrFixStacktrace(err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(err?.message || 'Development server error.');
      }
    });
  } catch (err) {
    console.error('[DOCS:DEV] Request failed', err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Request failed.' }));
  }
});
server.listen(port, host, () => console.info(`Docs instance running at http://${host}:${port}`));
server.on('close', () => vite.close());
