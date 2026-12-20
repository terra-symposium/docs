#!/usr/bin/env node
import { createServer as createHttpServer } from 'node:http';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build, createServer } from 'vite';
import { handleAuthRequest, handleDocsRequest } from './server.mjs';
import { mergeHostedDocsAuthSettings } from '@terra-symposium/auth/docs/hosted-policy';

const runtimeDir = dirname(fileURLToPath(import.meta.url));
const clientDir = resolve(runtimeDir, 'client');
const args = process.argv.slice(2);
const command = args.find((arg) => !arg.startsWith('--')) || 'dev';
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
const configPath = resolve(option('--config', 'docs.json'));
let config = JSON.parse(await readFile(configPath, 'utf8'));
try {
  const manifest = JSON.parse(await readFile(resolve(process.cwd(), 'package.json'), 'utf8'));
  config = mergeHostedDocsAuthSettings(config, manifest.docs);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const schema = await readFile(resolve(runtimeDir, 'schema.sql'), 'utf8');
const configSource = { config, schema };
const generatedRuntimeRoot = resolve(process.cwd(), '.netlify/docs-runtime');
async function prepareNetlifyFunctions() {
  await mkdir(resolve(generatedRuntimeRoot, 'dist'), { recursive: true });
  await cp(resolve(runtimeDir, '../dist/lib'), resolve(generatedRuntimeRoot, 'dist/lib'), { recursive: true, force: true });
  await cp(runtimeDir, resolve(generatedRuntimeRoot, 'runtime'), { recursive: true, force: true });
  await rm(resolve(generatedRuntimeRoot, 'runtime/netlify/instance.mjs'), { force: true });
  await writeFile(resolve(generatedRuntimeRoot, 'runtime/instance.mjs'), `export const config = ${JSON.stringify(config)};\nexport const schema = ${JSON.stringify(schema)};\n`);
}
const viteOptions = {
  configFile: resolve(runtimeDir, 'vite.config.mjs'),
  root: clientDir,
  define: { __DOCS_CONFIG__: JSON.stringify(config) },
};

if (command === 'build') {
  await build({ ...viteOptions, build: { outDir: resolve(process.cwd(), option('--out', 'dist')), emptyOutDir: true } });
  await prepareNetlifyFunctions();
  process.exit(0);
}

await prepareNetlifyFunctions();
const vite = await createServer({
  ...viteOptions,
  configFile: viteOptions.configFile,
  server: {
    middlewareMode: true,
    hmr: { server: undefined },
    fs: { allow: [process.cwd(), resolve(runtimeDir, '..'), resolve(runtimeDir, '../../styling')] },
    watch: { ignored: ['**/data/**'] },
  },
  appType: 'spa',
});
const host = option('--host', '127.0.0.1');
const port = Number(option('--port', String(config.port ?? 3000)));
const server = createHttpServer(async (request, response) => {
  try {
    const origin = `http://${request.headers.host || `${host}:${port}`}`;
    const url = new URL(request.url || '/', origin);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers(request.headers);
      const functionsProxyUrl = process.env.DOCS_FUNCTIONS_PROXY_URL;
      if (functionsProxyUrl) {
        headers.delete('host');
        headers.delete('content-length');
        const functionUrl = new URL(`${url.pathname}${url.search}`, functionsProxyUrl);
        const proxied = await fetch(functionUrl, {
          method: request.method,
          headers,
          ...(body && !['GET', 'HEAD'].includes(request.method || 'GET') ? { body } : {}),
        });
        const responseHeaders = Object.fromEntries(proxied.headers);
        const cookies = proxied.headers.getSetCookie();
        if (cookies.length) responseHeaders['set-cookie'] = cookies;
        response.writeHead(proxied.status, responseHeaders);
        response.end(Buffer.from(await proxied.arrayBuffer()));
        return;
      }
      const webRequest = new Request(url, { method: request.method, headers, ...(body && !['GET', 'HEAD'].includes(request.method || 'GET') ? { body } : {}) });
      const result = url.pathname.startsWith('/api/auth/') ? await handleAuthRequest(webRequest, configSource) : await handleDocsRequest(webRequest, configSource);
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    vite.middlewares(request, response, (error) => {
      if (error) vite.ssrFixStacktrace(error);
      if (!response.headersSent) {
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end(error?.message || 'Development server error.');
      }
    });
  } catch (error) {
    console.error('[DOCS:DEV] Request failed', error);
    if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Request failed.' }));
  }
});
server.listen(port, host, () => console.info(`Docs instance running at http://${host}:${port}`));
server.on('close', () => vite.close());
