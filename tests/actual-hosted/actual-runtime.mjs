/**
 * tests/actual-hosted/actual-runtime.mjs
 * Seeds the real hosted Docs app in one verified disposable local PostgreSQL database.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ensureDocsAccessSchema } from '@terra-symposium/auth/docs/access';
import { parse } from 'yaml';
import { validateDatabaseUrl } from '../cloud-playground/safety.mjs';

// These identities and password are intentionally synthetic and usable only in the disposable database.
export const HOSTED_TEST_PASSWORD = 'Local-Docs-Acceptance-Only-2027!';
export const HOSTED_TEST_ACCOUNTS = {
  'writer-alpha': { role: 'editor', scope: '0-consumer', permission: 'write' },
  'reader-alpha': { role: 'reader', scope: '0-consumer', permission: 'read' },
  'writer-beta': { role: 'editor', scope: '1-developer', permission: 'write' },
};

export const HOSTED_TEST_PAGES = [
  { source: 'README.md', path: 'index.md', title: 'Docs' },
  { source: 'docs/0-consumer/0-installation/0-getting-started.mdx', path: '0-consumer/0-installation/0-getting-started.mdx' },
  { source: 'docs/0-consumer/1-authoring/1-leaf.mdx', path: '0-consumer/1-authoring/1-leaf/index.md' },
  { source: 'docs/1-developer/0-overview/0-overview.mdx', path: '1-developer/0-overview/0-overview.mdx' },
];

/**
 * Reads real repository documentation as hosted page metadata and source without substituting test prose.
 *
 * @param root Repository root containing the authored Docs leaves.
 * @param template Original Markdown path and canonical hosted storage path.
 *
 * @return Page title, description and authored Markdown body.
 */
async function readPage(root, template) {
  const authored = await readFile(resolve(root, template.source), 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(authored);
  const metadata = frontmatter ? (parse(frontmatter[1]) ?? {}) : {};
  return { title: String(metadata.title ?? template.title ?? ''), description: String(metadata.description ?? ''), source: frontmatter ? authored.slice(frontmatter[0].length) : authored };
}

// hygiene-ignore single-use -- Separate the database identity check and seed transaction from the runner lifecycle.
/**
 * Seeds only an empty, uniquely named disposable local PostgreSQL DB with actual runtime schema, pages and verified fixture users.
 *
 * @param pool Guarded PostgreSQL connection pool supplied by the cloud launcher.
 * @param databaseUrl Local per-run database URL, checked before allowing schema statements.
 * @param root Repository root.
 *
 * @return Completion after committing the real hosted documents and account warrants.
 */
export async function seedActualDocs(pool, databaseUrl, root) {
  // hygiene-ignore single-use -- Validate the connection URL before issuing a database query; this guards target identity before seed writes.
  const expected = decodeURIComponent(validateDatabaseUrl(databaseUrl, '1').pathname.slice(1));
  if ((await pool.query('SELECT current_database() AS name')).rows[0]?.name !== expected) throw new Error('Refusing to seed an unexpected database identity.');
  await pool.query(await readFile(resolve(root, 'runtime/schema.sql'), 'utf8'));
  await ensureDocsAccessSchema(pool, 'postgres');
  const postgres = await pool.connect();
  try {
    await postgres.query('BEGIN');
    if ((await postgres.query('SELECT (SELECT count(*) FROM docs_pages)::int + (SELECT count(*) FROM "user")::int AS total')).rows[0].total !== 0)
      throw new Error('Refusing to seed a nonempty Docs instance.');
    for (const [i, template] of HOSTED_TEST_PAGES.entries()) {
      const page = await readPage(root, template);
      if (!page.title || !page.source.trim()) throw new Error(`Authored page is missing metadata or source: ${template.source}`);
      await postgres.query('INSERT INTO docs_pages(path,title,description,source,position) VALUES($1,$2,$3,$4,$5)', [template.path, page.title, page.description, page.source, i]);
    }
    // The installed Auth package's own Better Auth crypto is used; no synthetic cookie/session bypass.
    const { hashPassword } = await import(pathToFileURL(createRequire(import.meta.resolve('@terra-symposium/auth/server')).resolve('better-auth/crypto')).href);
    for (const [name, scope] of Object.entries(HOSTED_TEST_ACCOUNTS)) {
      const id = randomUUID();
      await postgres.query('INSERT INTO "user"(id,name,email,"emailVerified","firstName","lastName") VALUES($1,$2,$3,true,$4,$5)', [id, name, `${name}@example.test`, 'Synthetic', 'Reviewer']);
      await postgres.query('INSERT INTO "account"(id,"accountId","providerId","userId",password) VALUES($1,$2,$3,$4,$5)', [
        randomUUID(),
        id,
        'credential',
        id,
        await hashPassword(HOSTED_TEST_PASSWORD),
      ]);
      await postgres.query('INSERT INTO docs_auth_access(user_id,role,warrants) VALUES($1,$2,$3::jsonb)', [
        id,
        scope.role,
        JSON.stringify([
          { path: 'index.md', permission: 'read' },
          { path: `${scope.scope}/${'**'}`, permission: scope.permission },
        ]),
      ]);
    }
    await postgres.query('COMMIT');
  } catch (err) {
    await postgres.query('ROLLBACK');
    throw err;
  } finally {
    postgres.release();
  }
}

// hygiene-ignore single-use -- Keep the runtime-project preparation API separate from the process runner and cleanup lifecycle.
/**
 * Creates an isolated runtime project and a minimal non-production child process environment.
 *
 * @param databaseUrl Verified local disposable database URL.
 *
 * @return Temporary project path, actual CLI config and isolated environment.
 */
export async function prepareActualDocsRuntime(databaseUrl) {
  validateDatabaseUrl(databaseUrl, '1');
  const cwd = await mkdtemp(join(tmpdir(), 'terra-docs-actual-host-'));
  try {
    const cfgPath = join(cwd, 'docs.json');
    await writeFile(join(cwd, 'package.json'), JSON.stringify({ name: 'terra-docs-actual-acceptance', private: true, type: 'module' }));
    await writeFile(
      cfgPath,
      JSON.stringify({
        title: 'Docs',
        description: 'Docs workspace and Markdown site generator.',
        hue: 165,
        database: { environmentVariable: 'CLOUD_PLAYGROUND_DATABASE_URL' },
        auth: {
          enabled: true,
          workflow: 'form',
          registration: { enabled: false },
          emailVerification: { required: true },
          methods: { emailPassword: true },
          warrants: { enabled: true },
          providers: { google: { enabled: false }, microsoft: { enabled: false }, github: { enabled: false } },
        },
      }),
    );
    // Allowlist system execution variables only; do not import personal Auth, SMTP, hosted database or function-proxy credentials.
    return {
      cwd,
      configPath: cfgPath,
      env: {
        ...Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'USER'].flatMap((n) => (process.env[n] === undefined ? [] : [[n, process.env[n]]]))),
        CI: 'true',
        NODE_ENV: 'development',
        DOCS_INSTANCE_LOCAL: '1',
        CLOUD_PLAYGROUND_DATABASE_URL: databaseUrl,
        CLOUD_PLAYGROUND_DISPOSABLE_DB: '1',
      },
    };
  } catch (err) {
    await rm(cwd, { recursive: true, force: true });
    throw err;
  }
}
