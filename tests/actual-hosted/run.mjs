/**
 * tests/actual-hosted/run.mjs
 * Runs the real hosted Docs CLI with one per-run disposable PostgreSQL container.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { validateDatabaseUrl } from '../cloud-playground/safety.mjs';
import { resolveLocalDockerEndpoint } from './docker-safety.mjs';
import { prepareActualDocsRuntime, seedActualDocs } from './actual-runtime.mjs';

const runId = randomUUID().replaceAll('-', '').slice(0, 12);
const containerName = `terra-docs-cloud-playground-${runId}`;
const databaseName = `terra_docs_playground_test_${runId}`;
const children = new Set();
const sharedEnv = {
  ...process.env,
  ASTRO_TELEMETRY_DISABLED: '1',
  CI: process.env.CI ?? 'true',
  PNPM_HOME: process.env.PNPM_HOME ?? '/workspace/.pnpm-home',
  XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ?? '/workspace/.config',
  XDG_DATA_HOME: process.env.XDG_DATA_HOME ?? '/workspace/.local/share',
  XDG_CACHE_HOME: process.env.XDG_CACHE_HOME ?? '/workspace/.cache',
};
const dockerEnv = { ...sharedEnv };
// The explicit local Unix endpoint below is the sole authority for Docker operations.
for (const key of ['DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_TLS_VERIFY', 'DOCKER_CERT_PATH']) delete dockerEnv[key];
let dockerEndpoint;
let ownsContainer = false;
let pool;
let runtimeProject;
let localCluster;
let stopping = false;

/**
 * Spawns a managed test process and tracks it until exit for cleanup.
 *
 * @param cmd Executable to launch.
 * @param args Argument list for that executable.
 * @param opts Explicit process options overriding the shared defaults.
 *
 * @return Tracked child process.
 */
function start(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { stdio: 'inherit', env: sharedEnv, ...opts });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

/**
 * Waits for a managed child to exit, rejecting on process errors.
 *
 * @param child Existing child process.
 *
 * @return Exit code, or one when no code is supplied.
 */
function waitForExit(child) {
  if (child.exitCode !== null) return Promise.resolve(child.exitCode);
  return new Promise((res, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => res(code ?? 1));
  });
}

// hygiene-ignore single-use -- Keep the asynchronous termination and exit-wait sequence separate from the remaining cleanup lifecycle.
/**
 * Terminates only the children started by this runner, allowing a bounded graceful shutdown.
 *
 * @return Completion after signalling any remaining tracked processes.
 */
async function stopChildren() {
  for (const child of children) child.kill('SIGTERM');
  await Promise.all([...children].map((c) => Promise.race([waitForExit(c).catch(() => 1), delay(3000)])));
  for (const child of children) child.kill('SIGKILL');
  children.clear();
}

/**
 * Cleans up the exact resources owned by this test run; repeated calls do nothing.
 *
 * @return Completion after closing the pool, children and owned disposable resources.
 */
async function cleanup() {
  if (stopping) return;
  stopping = true;
  if (pool) await pool.end().catch((err) => console.error('PostgreSQL pool close failed:', err.message));
  await stopChildren();
  if (runtimeProject) await rm(runtimeProject.cwd, { recursive: true, force: true });
  if (localCluster) await rm(localCluster, { recursive: true, force: true });
  if (ownsContainer && dockerEndpoint) spawnSync('docker', ['--host', dockerEndpoint, 'rm', '-f', containerName], { env: dockerEnv, stdio: 'ignore' });
}

process.once('SIGINT', async () => {
  await cleanup();
  process.exit(130);
});
process.once('SIGTERM', async () => {
  await cleanup();
  process.exit(143);
});

try {
  let port;
  const localBin = process.env.ACTUAL_HOSTED_LOCAL_POSTGRES_BIN;
  if (localBin) {
    localCluster = await mkdtemp(join(tmpdir(), 'terra-docs-local-pg-'));
    const passwordFile = join(localCluster, 'password');
    const dbDir = join(localCluster, 'data');
    await writeFile(passwordFile, 'playground\n', { mode: 0o600 });
    if (
      (await waitForExit(
        start(resolve(localBin, 'initdb'), [
          '-D',
          dbDir,
          '--username=playground',
          '--pwfile',
          passwordFile,
          '--auth-host=scram-sha-256',
          '--auth-local=trust',
          '--locale=C',
          '--encoding=UTF8',
          '--no-sync',
        ]),
      )) !== 0
    )
      throw new Error('Disposable local PostgreSQL initialization failed');
    await rm(passwordFile);
    port = await new Promise((done, reject) => {
      const server = createServer();
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        // hygiene-ignore single-use -- Read the listening socket address before closing; server.address() becomes null after close.
        const address = server.address();
        server.close(() => done(address.port));
      });
    });
    const db = start(resolve(localBin, 'postgres'), ['-D', dbDir, '-h', '127.0.0.1', '-p', String(port), '-c', 'unix_socket_directories=']);
    const admin = new pg.Pool({ connectionString: `postgres://playground:playground@127.0.0.1:${port}/postgres`, connectionTimeoutMillis: 1200 });
    try {
      let connected = false;
      for (let i = 0; i < 60; i++) {
        try {
          await admin.query('SELECT 1');
          connected = true;
          break;
        } catch {
          if (db.exitCode !== null) throw new Error('Disposable local PostgreSQL exited before readiness');
          await delay(250);
        }
      }
      if (!connected) throw new Error('Disposable local PostgreSQL did not become ready');
      if (!/^terra_docs_playground_test_[a-f0-9]{12}$/.test(databaseName)) throw new Error('Invalid generated disposable DB name');
      await admin.query(`CREATE DATABASE "${databaseName}"`);
    } finally {
      await admin.end();
    }
  } else {
    dockerEndpoint = resolveLocalDockerEndpoint(sharedEnv, dockerEnv);
    const docker = start(
      'docker',
      [
        '--host',
        dockerEndpoint,
        'run',
        '--rm',
        '--name',
        containerName,
        '-e',
        'POSTGRES_USER=playground',
        '-e',
        'POSTGRES_PASSWORD=playground',
        '-e',
        `POSTGRES_DB=${databaseName}`,
        '-p',
        '127.0.0.1::5432',
        'postgres:17-alpine',
      ],
      { env: dockerEnv },
    );
    ownsContainer = true;

    for (let i = 0; i < 90; i++) {
      const match = spawnSync('docker', ['--host', dockerEndpoint, 'port', containerName, '5432/tcp'], { env: dockerEnv, encoding: 'utf8' })
        .stdout?.trim()
        .match(/(?:127\.0\.0\.1|\[::1\]):(\d+)/);
      if (match) {
        port = Number(match[1]);
        break;
      }
      if (docker.exitCode !== null) throw new Error(`Disposable PostgreSQL container exited (${docker.exitCode})`);
      await delay(250);
    }
    if (!port) throw new Error('Docker did not publish PostgreSQL on a loopback port');
  }

  const databaseUrl = `postgres://playground:playground@127.0.0.1:${port}/${databaseName}`;
  validateDatabaseUrl(databaseUrl, '1');
  pool = new pg.Pool({ connectionString: databaseUrl });
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try {
      await pool.query('SELECT 1');
      ready = true;
      break;
    } catch {
      await delay(500);
    }
  }
  if (!ready) throw new Error('Disposable PostgreSQL did not become ready');

  if ((await waitForExit(start('pnpm', ['run', 'build']))) !== 0) throw new Error('Docs library build failed');
  const repoRoot = resolve(import.meta.dirname, '../..');
  await seedActualDocs(pool, databaseUrl, repoRoot);
  runtimeProject = await prepareActualDocsRuntime(databaseUrl);
  const server = start(process.execPath, [resolve(repoRoot, 'runtime/cli.mjs'), 'dev', '--config', runtimeProject.configPath, '--port', '4338', '--host', '127.0.0.1'], {
    cwd: runtimeProject.cwd,
    env: runtimeProject.env,
  });
  let appReady = false;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch('http://127.0.0.1:4338/api/docs?path=/');
      if (res.status === 401 && (await res.json()).authRequired === true) {
        appReady = true;
        break;
      }
    } catch (err) {
      if (i === 59) console.error('Final readiness probe failed:', err);
    }
    if (server.exitCode !== null) break;
    await delay(500);
  }
  if (!appReady) throw new Error('Actual hosted Docs runtime did not become ready');
  console.log(`Actual hosted Docs runtime ready at http://127.0.0.1:4338/ with disposable database ${databaseName}.`);
  await waitForExit(server);
} finally {
  await cleanup();
}
