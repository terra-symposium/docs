/**
 * runtime/server.mjs
 * Runs the configured hosted Docs data and authentication request handlers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createTerraAuth } from '@terra-symposium/auth/server';
import { createDocsAuth, guardDocsAuthRequest } from '@terra-symposium/auth/docs';
import { ensureDocsAccessSchema, getDocsAuthAccess } from '@terra-symposium/auth/docs/access';
import { checkHostedDocsEmail, createHostedDocsOtpSender, handleHostedDocsAuthRequest } from '@terra-symposium/auth/docs/hosted-server';
import { hostedDocsCanManageUsers, hostedDocsCanRead, hostedDocsCanWrite, resolveHostedDocsPolicy } from '@terra-symposium/auth/docs/hosted-policy';
import { mdToDocsVal } from '../dist/lib/lib/docs/markdown-model.js';
import { hasWarrant, normalizeWarrantTarget, parseWarrant } from './warrants.mjs';
import { routeFor, pathForRoute, buildHostedTree, hostedSearchIndex } from './navigation.mjs';
import { hostedWriteSource, canPersistHostedSource } from './content.mjs';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

const { Pool } = pg;
let runtimePromise;

/**
 * Creates a no-store JSON response.
 *
 * @param data Serializable response body.
 * @param status HTTP status.
 * @param headers Additional response headers.
 *
 * @return HTTP response.
 */
const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });

/**
 * Checks that a page path is a lower-case Markdown path.
 *
 * @param val Untrusted requested path.
 *
 * @return Whether the path matches the allowed Docs shape.
 */
function safePath(val) {
  return typeof val === 'string' && /^(?:index|[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)\.mdx?$/u.test(val);
}

export { hasWarrant };

/**
 * Checks the applicable hosted policy or legacy warrant for reading a page.
 *
 * @param runtime Prepared runtime.
 * @param user Authenticated user or null.
 * @param path Resource path.
 *
 * @return Whether reading is authorized.
 */
function canRead(runtime, user, path) {
  return hostedDocsCanRead(runtime.authPolicy, user, path, runtime.adminEmails, runtime.config.auth?.readAccess);
}

/**
 * Checks the applicable hosted policy or legacy warrant for modifying a page.
 *
 * @param runtime Prepared runtime.
 * @param user Authenticated user or null.
 * @param path Resource path.
 *
 * @return Whether writing is authorized.
 */
function canWrite(runtime, user, path) {
  return hostedDocsCanWrite(runtime.authPolicy, user, path, runtime.adminEmails);
}

/**
 * Checks administrator access against the active Docs policy.
 *
 * @param runtime Prepared runtime.
 * @param user Authenticated user.
 *
 * @return Whether user management is authorized.
 */
function isAdmin(runtime, user) {
  return hostedDocsCanManageUsers(runtime.authPolicy, user, runtime.adminEmails);
}

const runtimeLifecycle = {
  /**
   * Prepares the database schema, Auth policy, providers and instance metadata.
   *
   * @param cfgSrc Configured instance and database schema.
   * @param req Incoming request used for origin resolution.
   *
   * @return Initialized runtime.
   */
  async initialize(cfgSrc, req) {
    const cfg = cfgSrc?.config ?? cfgSrc ?? {};
    const authPolicy = resolveHostedDocsPolicy(cfg.auth);
    const schema = cfgSrc?.schema;
    if (typeof schema !== 'string') throw new Error('The Docs instance must provide its database schema.');
    const databaseEnvironmentVariables = [
      ...new Set(
        [
          cfg.database?.environmentVariable,
          ...(Array.isArray(cfg.database?.fallbackEnvironmentVariables) ? cfg.database.fallbackEnvironmentVariables : []),
          'NETLIFY_DB_URL',
          'NETLIFY_DATABASE_URL',
          'DATABASE_URL',
        ].filter((n) => typeof n === 'string' && /^[A-Z][A-Z0-9_]*$/u.test(n)),
      ),
    ];
    const databaseUrl = databaseEnvironmentVariables.map((n) => process.env[n]).find(Boolean);
    if (!databaseUrl) throw new Error(`Set ${databaseEnvironmentVariables.join(' or ')} to the hosted PostgreSQL database.`);
    if (process.env.DOCS_INSTANCE_LOCAL === '1' && !['localhost', '127.0.0.1', '::1'].includes(new URL(databaseUrl).hostname)) {
      throw new Error('Local Docs development refuses a non-local database connection.');
    }
    const pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 15000 });
    pool.on('error', (err) => console.error('[DOCS:DB] PostgreSQL pool error', err.message));
    const database = await pool.connect();
    try {
      await database.query('BEGIN');
      await database.query("SELECT pg_advisory_xact_lock(hashtext('terra-docs-runtime-schema'))");
      await database.query(schema);
      await database.query('COMMIT');
    } catch (err) {
      await database.query('ROLLBACK');
      throw err;
    } finally {
      database.release();
    }
    if (authPolicy?.enabled) await ensureDocsAccessSchema(pool, 'postgres');
    await pool.query(
      `INSERT INTO docs_runtime_secrets(name,value) VALUES('better_auth_secret',$1)
     ON CONFLICT(name) DO NOTHING`,
      [randomBytes(48).toString('base64url')],
    );
    const secret = (await pool.query("SELECT value FROM docs_runtime_secrets WHERE name='better_auth_secret'")).rows[0].value;
    const adminEmails = (cfg.auth?.adminEmails ?? []).map((e) => String(e).trim().toLowerCase());
    const sendVerificationOTP = createHostedDocsOtpSender();
    const configuredProviders = Array.isArray(cfg.auth?.providers) ? cfg.auth.providers : ['google', 'microsoft'];
    const localProviders = {
      google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      microsoft: Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
    };
    // hygiene-ignore single-use -- Snapshot visible provider capability flags before creating the Auth service.
    const providers = {
      google: authPolicy ? Boolean(authPolicy.google) : Boolean(localProviders.google && configuredProviders.includes('google')),
      microsoft: authPolicy ? Boolean(authPolicy.microsoft) : Boolean(localProviders.microsoft && configuredProviders.includes('microsoft')),
      emailSignup: authPolicy
        ? Boolean(authPolicy.methods.emailPassword && authPolicy.registrationEnabled && (!authPolicy.requireEmailVerification || sendVerificationOTP))
        : Boolean(sendVerificationOTP),
    };
    const configuredOrigin = cfg.auth?.baseURL || process.env.BETTER_AUTH_URL;
    const origin = configuredOrigin ? configuredOrigin.replace(/\/$/u, '') : new URL(req.url).origin;
    // hygiene-ignore single-use -- Construct the Auth instance once at startup before returning the configured runtime.
    const auth = authPolicy?.enabled
      ? createDocsAuth({
          settings: { ...cfg.auth, database: { ...cfg.auth?.database, provider: 'postgres' } },
          database: pool,
          sendVerificationOTP,
          baseURL: origin,
          trustedOrigins: [origin, 'http://127.0.0.1:3000', 'http://localhost:3000'],
          secret,
        }).auth
      : createTerraAuth({
          baseURL: origin,
          trustedOrigins: [origin, 'http://127.0.0.1:3000', 'http://localhost:3000'],
          secret,
          database: pool,
          sendVerificationOTP,
          requireEmailVerification: true,
          databaseHooks: {
            user: {
              create: {
                after: async (user) => {
                  if (
                    adminEmails.includes(
                      String(user.email ?? '')
                        .trim()
                        .toLowerCase(),
                    )
                  ) {
                    await pool.query('UPDATE "user" SET warrants = array_append(warrants, $1) WHERE id = $2 AND NOT ($1 = ANY(warrants))', ['docs:admin', user.id]);
                  }
                },
              },
            },
          },
        });
    if ((await pool.query('SELECT count(*)::int AS count FROM docs_pages')).rows[0].count === 0) {
      const home = cfg.homePage ?? {};
      await pool.query('INSERT INTO docs_pages(path,title,description,source,hue) VALUES($1,$2,$3,$4,$5) ON CONFLICT(path) DO NOTHING', [
        'index.md',
        home.title || cfg.title || 'Documentation',
        home.description || cfg.description || '',
        home.source || '## Welcome\n\nAdd guides and reference pages from the Docs workspace.',
        Number(cfg.hue) || null,
      ]);
    }
    return { config: cfg, pool, auth, authPolicy, adminEmails, providers, socialMode: 'local', secret, mailerConfigured: Boolean(sendVerificationOTP) };
  },

  /**
   * Reuses the first initialized runtime for this instance process.
   *
   * @param req Incoming request.
   * @param cfgSrc Instance configuration and schema.
   *
   * @return Cached initialization promise.
   */
  get(req, cfgSrc) {
    if (!cfgSrc) throw new Error('Pass a Docs instance config and schema to the hosted runtime.');
    runtimePromise ??= runtimeLifecycle.initialize(cfgSrc, req);
    return runtimePromise;
  },
};

/**
 * Loads the current session user and corresponding Docs access state.
 *
 * @param runtime Prepared runtime.
 * @param req Incoming request carrying Auth headers.
 *
 * @return Current authorized user or null.
 */
async function currUser(runtime, req) {
  if (runtime.authPolicy && !runtime.authPolicy.enabled) return null;
  const session = await runtime.auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return null;
  const user = (await runtime.pool.query('SELECT id, name, email, image, warrants FROM "user" WHERE id = $1', [session.user.id])).rows[0];
  if (!user) return null;
  if (runtime.authPolicy) {
    user.docsAccess = await getDocsAuthAccess(runtime.pool, user.id, 'postgres');
    return user;
  }
  user.warrants ??= [];
  if (runtime.adminEmails.includes(String(user.email).trim().toLowerCase()) && !user.warrants.includes('docs:admin')) {
    user.warrants = [...user.warrants, 'docs:admin'];
    await runtime.pool.query('UPDATE "user" SET warrants = $1 WHERE id = $2', [user.warrants, user.id]);
  }
  return user;
}

/**
 * Reads all stored page rows in navigation order.
 *
 * @param runtime Prepared runtime.
 *
 * @return Page rows.
 */
async function pages(runtime) {
  return (await runtime.pool.query('SELECT path, title, description, source, hue, revision, updated_at FROM docs_pages ORDER BY position, path')).rows;
}

/**
 * Builds the visible navigation tree from stored pages and current access.
 *
 * @param runtime Prepared runtime.
 * @param rows Stored page rows.
 * @param user Current user or null.
 *
 * @return Authorized page tree.
 */
function treeFor(runtime, rows, user) {
  return buildHostedTree(
    rows,
    (path) => canRead(runtime, user, path),
    (path) => canWrite(runtime, user, path),
  );
}

/**
 * Loads one valid Markdown document with metadata.
 *
 * @param runtime Prepared runtime.
 * @param path Requested Markdown path.
 *
 * @return Page record or null when absent or invalid.
 */
async function doc(runtime, path) {
  if (!safePath(path)) return null;
  const page = (await runtime.pool.query('SELECT path, title, description, source, hue, revision, updated_at FROM docs_pages WHERE path = $1', [path])).rows[0];
  return page
    ? {
        id: page.path,
        path: page.path,
        pathname: routeFor(page.path),
        title: page.title,
        description: page.description,
        source: page.source,
        hue: page.hue,
        updatedAt: page.updated_at,
        revision: page.revision,
      }
    : null;
}

/**
 * Enforces sign-in for protected operations.
 *
 * @param runtime Prepared runtime.
 * @param req Incoming HTTP request.
 *
 * @return Current user or unauthorized response.
 */
async function requireSession(runtime, req) {
  const user = await currUser(runtime, req);
  return user ? { user } : { response: json({ error: 'Sign in to continue.' }, 401) };
}

const docsHandlers = {
  /**
   * Reads the authorized document, navigation and account state.
   *
   * @param runtime Prepared runtime.
   * @param req Incoming GET request.
   *
   * @return No-store JSON response.
   */
  async read(runtime, req) {
    const user = await currUser(runtime, req);
    if (runtime.authPolicy?.enabled && !user)
      return json(
        {
          error: 'Sign in to continue.',
          authRequired: true,
          providers: runtime.providers,
          socialMode: runtime.socialMode,
          emailPasswordEnabled: runtime.authPolicy.methods.emailPassword,
          workflow: runtime.authPolicy.workflow,
          siteTitle: runtime.config.title,
        },
        401,
      );
    const allPages = await pages(runtime);
    const path = pathForRoute(new URL(req.url).searchParams.get('path') || '/', allPages);
    if (path === null) return json({ error: 'Invalid document path.' }, 400);
    const document = (await doc(runtime, path)) || (path === 'index.md' ? await doc(runtime, allPages[0]?.path) : null);
    if (document && !canRead(runtime, user, document.path)) return json({ error: 'Document not found.' }, 404);
    return json({
      tree: treeFor(runtime, allPages, user),
      document,
      canEdit: Boolean(user && document && canWrite(runtime, user, document.path)),
      canAdmin: Boolean(user && !runtime.authPolicy && isAdmin(runtime, user)),
      auth: runtime.authPolicy
        ? { enabled: runtime.authPolicy.enabled === true, warrantsEnabled: runtime.authPolicy.warrantsEnabled === true }
        : { enabled: runtime.config.auth?.readAccess === 'warrants', warrantsEnabled: runtime.config.auth?.readAccess === 'warrants' },
      user: user ? { id: user.id, name: user.name, email: user.email, image: user.image } : null,
      providers: runtime.providers,
      socialMode: runtime.socialMode,
      emailPasswordEnabled: runtime.authPolicy?.methods.emailPassword ?? true,
      workflow: runtime.authPolicy?.workflow ?? 'form',
      siteTitle: runtime.config.title,
      siteDescription: runtime.config.description,
      hue: runtime.config.hue,
    });
  },

  /**
   * Returns the current authenticated user's search index from the same warrant-filtered page rows as navigation.
   *
   * @param runtime Prepared runtime.
   * @param req Incoming GET request.
   *
   * @return No-store authorised search records, or a sign-in challenge.
   */
  async search(runtime, req) {
    const user = await currUser(runtime, req);
    if (runtime.authPolicy?.enabled && !user) return json({ error: 'Sign in to continue.' }, 401);
    return json(hostedSearchIndex(await pages(runtime), (path) => canRead(runtime, user, path)));
  },

  /**
   * Lists users or changes legacy warrants through the administrator guard.
   *
   * @param runtime Prepared runtime.
   * @param req Incoming request.
   *
   * @return No-store JSON response.
   */
  async admin(runtime, req) {
    if (runtime.authPolicy) return json({ error: 'Manage roles and path warrants in the configured project database.' }, 404);
    const admin = await requireSession(runtime, req);
    if (admin.response) return admin.response;
    if (!isAdmin(runtime, admin.user)) return json({ error: 'The docs:admin warrant is required.' }, 403);
    if (req.method === 'GET') {
      const [users, docs] = await Promise.all([runtime.pool.query('SELECT id, name, email, image, warrants FROM "user" ORDER BY lower(email)'), pages(runtime)]);
      const configuredAdmins = new Set(runtime.adminEmails);
      return json({
        users: users.rows.map((u) => ({
          ...u,
          isAdmin: isAdmin(runtime, u),
          configuredAdmin: configuredAdmins.has(String(u.email ?? '').toLowerCase()),
        })),
        documents: docs.map(({ path: p, title: t }) => ({ path: p, title: t })),
      });
    }
    if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    const input = await req.json();
    const subjectId = String(input.userId ?? '');
    const warrant = String(input.warrant ?? '');
    const action = input.action;
    if (
      !(
        warrant === 'docs:admin' ||
        warrant === 'docs:write' ||
        warrant === 'docs/*' ||
        warrant === 'docs/read/*' ||
        warrant === 'docs/write/*' ||
        /^docs\/(?:read|write)\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/u.test(warrant)
      ) ||
      !subjectId ||
      !['grant', 'revoke'].includes(action)
    )
      return json({ error: 'Invalid warrant update.' }, 400);
    if (action === 'revoke' && warrant === 'docs:admin') {
      const database = await runtime.pool.connect();
      try {
        await database.query('BEGIN');
        await database.query("SELECT pg_advisory_xact_lock(hashtext('terra-docs-admin-warrants'))");
        const tgt = await database.query('SELECT email,warrants FROM "user" WHERE id = $1 FOR UPDATE', [subjectId]);
        if (!tgt.rows[0]) {
          await database.query('ROLLBACK');
          return json({ error: 'User not found.' }, 404);
        }
        const tgtEmail = String(tgt.rows[0].email ?? '').toLowerCase();
        if (tgt.rows[0].warrants?.includes('docs:admin') || runtime.adminEmails.includes(tgtEmail)) {
          // hygiene-ignore single-use -- Complete the administrator count under the transaction lock even when the configured email guard would short-circuit.
          const count = await database.query('SELECT count(*)::int AS count FROM "user" WHERE $1 = ANY(warrants) OR lower(email) = ANY($2::text[])', ['docs:admin', runtime.adminEmails]);
          if (runtime.adminEmails.includes(tgtEmail) || count.rows[0].count <= 1) {
            await database.query('ROLLBACK');
            return json({ error: 'At least one administrator must retain access.' }, 409);
          }
        }
        // hygiene-ignore single-use -- Preserve the UPDATE result across COMMIT, returning only after the transaction commits.
        const updated = await database.query('UPDATE "user" SET warrants = array_remove(warrants, $2), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [subjectId, warrant]);
        await database.query('COMMIT');
        return json({ user: updated.rows[0] });
      } catch (err) {
        await database.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        database.release();
      }
    }
    let updated;
    if (action === 'revoke' && warrant.startsWith('docs/write/')) {
      const curr = await runtime.pool.query('SELECT warrants FROM "user" WHERE id = $1', [subjectId]);
      if (!curr.rows[0]) return json({ error: 'User not found.' }, 404);
      const tgt = normalizeWarrantTarget(warrant.slice('docs/write/'.length));
      updated = await runtime.pool.query('UPDATE "user" SET warrants = $2, "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [
        subjectId,
        (curr.rows[0].warrants ?? []).filter((e) => {
          const rule = parseWarrant(e);
          return !(rule?.permission === 'write' && !rule.global && rule.target === tgt);
        }),
      ]);
    } else if (action === 'revoke' && warrant === 'docs:write') {
      updated = await runtime.pool.query('UPDATE "user" SET warrants = array_remove(array_remove(array_remove(warrants, $2), $3), $4), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [
        subjectId,
        'docs:write',
        'docs/*',
        'docs/write/*',
      ]);
    } else {
      updated = await runtime.pool.query(
        action === 'grant'
          ? 'UPDATE "user" SET warrants = CASE WHEN $2 = ANY(warrants) THEN warrants ELSE array_append(warrants, $2) END, "updatedAt" = now() WHERE id = $1 RETURNING id, warrants'
          : 'UPDATE "user" SET warrants = array_remove(warrants, $2), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants',
        [subjectId, warrant],
      );
    }
    return updated.rows[0] ? json({ user: updated.rows[0] }) : json({ error: 'User not found.' }, 404);
  },

  /**
   * Dispatches workspace operations after enforcing session and path permissions.
   *
   * @param runtime Prepared runtime.
   * @param req Incoming POST request.
   *
   * @return Action result or guard error.
   */
  async action(runtime, req) {
    const { op, input = {} } = await req.json();
    const data = input && typeof input === 'object' ? input : {};
    if (
      !['read.doc.list', 'read.doc.get', 'read.doc.attachments', 'read.doc.resolvePath', 'read.util.pathname', 'read.util.node', 'read.source.body', 'read.tsdocs'].includes(op) &&
      !String(op).startsWith('write.')
    )
      return json({ error: 'Unsupported Docs operation.' }, 400);
    let user = null;
    if (runtime.authPolicy?.enabled || String(op).startsWith('write.')) {
      const auth = await requireSession(runtime, req);
      if (auth.response) return auth.response;
      user = auth.user;
    } else if (runtime.config.auth?.readAccess === 'warrants') {
      user = await currUser(runtime, req);
    }
    const reqPath = data.path ?? data.id ?? (op === 'read.doc.get' && typeof data.pathname === 'string' ? pathForRoute(data.pathname, await pages(runtime)) : '');
    if (reqPath === null) return json({ error: 'Invalid document path.' }, 400);
    const path = String(reqPath);
    if (String(op).startsWith('write.') && !canWrite(runtime, user, op === 'write.doc.commit' ? String(data.cur ?? '') : path)) return json({ error: 'A matching Docs warrant is required.' }, 403);
    let result = null;
    if (op === 'read.doc.list') result = data.type === 'nav' ? treeFor(runtime, await pages(runtime), user) : [];
    else if (op === 'read.doc.get') {
      const document = await doc(runtime, path);
      if (document && !canRead(runtime, user, document.path)) return json({ error: 'Document not found.' }, 404);
      result = document;
    } else if (op === 'read.doc.attachments') result = Array.isArray(data.paths) ? Object.fromEntries(data.paths.map((n) => [n, []])) : [];
    else if (op === 'read.doc.resolvePath') {
      const title =
        String(data.title ?? 'Untitled')
          .toLowerCase()
          .replace(/[^a-z0-9]+/gu, '-')
          .replace(/^-|-$/gu, '') || 'untitled';
      const pathInput = String(data.path ?? '').replace(HygieneRegex.REGEX_GU_REGEX_3(), '');
      const parent = /\.(?:md|mdx)$/iu.test(pathInput) ? pathInput.slice(0, Math.max(0, pathInput.lastIndexOf('/'))) : pathInput;
      let candidate = `${parent ? `${parent}/` : ''}${title}.md`;
      let suffix = 2;
      while (await doc(runtime, candidate)) candidate = `${parent ? `${parent}/` : ''}${title}-${suffix++}.md`;
      result = { path: candidate, dir: parent || '.' };
    } else if (op === 'read.util.pathname') result = routeFor(String(data.path ?? 'index.md'));
    else if (op === 'read.util.node') result = { title: String(data.val ?? ''), origName: String(data.val ?? ''), type: 'branch' };
    else if (op === 'read.source.body') result = mdToDocsVal(String(data.source ?? ''));
    else if (op === 'read.tsdocs') result = { docs: [], scopes: [] };
    else if (op === 'write.doc.save' || op === 'write.doc.editor') {
      if (!safePath(path)) return json({ error: 'Choose a valid lower-case Markdown path.' }, 400);
      const old = await doc(runtime, path);
      let src;
      try {
        src = hostedWriteSource(data, old?.source ?? '');
      } catch {
        return json({ error: 'Document content must be valid Docs blocks or Markdown.' }, 400);
      }
      // hygiene-ignore single-use -- Snapshot the incoming title before the asynchronous previous-version write.
      const title = typeof data.title === 'string' ? data.title : (old?.title ?? path.split('/').at(-1).replace(HygieneRegex.REGEX_MDX_U_REGEX(), ''));
      // hygiene-ignore single-use -- Snapshot the incoming description before the asynchronous previous-version write.
      const desc = typeof data.description === 'string' ? data.description : (old?.description ?? '');
      // A new visual editor draft is intentionally empty until its first save. Existing documents still require nonempty saved content.
      if (!canPersistHostedSource(src, op, Boolean(old))) return json({ error: 'Document content must contain 1 to 1,000,000 characters.' }, 400);
      if (old) await runtime.pool.query('INSERT INTO docs_page_versions(path,title,description,source) VALUES($1,$2,$3,$4)', [path, old.title, old.description, old.source]);
      const row = (
        await runtime.pool.query(
          'INSERT INTO docs_pages(path,title,description,source,revision,updated_at) VALUES($1,$2,$3,$4,1,now()) ON CONFLICT(path) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, source=EXCLUDED.source, revision=docs_pages.revision+1, updated_at=now() RETURNING path,title,description,source,revision,updated_at',
          [path, title, desc, src],
        )
      ).rows[0];
      result = { ...row, id: row.path, pathname: routeFor(row.path) };
    } else if (op === 'write.doc.retitle') {
      const saved = await runtime.pool.query('UPDATE docs_pages SET title=$2, revision=revision+1, updated_at=now() WHERE path=$1 RETURNING path,title,description,source,revision,updated_at', [
        path,
        String(data.title ?? 'Untitled'),
      ]);
      result = saved.rows[0] ? { ...saved.rows[0], id: path, pathname: routeFor(path) } : null;
    } else if (op === 'write.doc.hue') {
      await runtime.pool.query('UPDATE docs_pages SET hue=$2, revision=revision+1, updated_at=now() WHERE path=$1', [path, Number(data.hue) || null]);
    } else if (op === 'write.doc.reorder') {
      await runtime.pool.query('UPDATE docs_pages SET position=$2, revision=revision+1, updated_at=now() WHERE path=$1', [path, Number(data.order) || 0]);
    } else if (op === 'write.doc.retargetSources') result = false;
    else if (op === 'write.doc.rm') {
      if (path === 'index.md') return json({ error: 'The home page cannot be deleted.' }, 400);
      await runtime.pool.query('DELETE FROM docs_pages WHERE path=$1', [path]);
    } else if (op === 'write.doc.commit') {
      const oldPath = String(data.cur ?? '');
      const newPath = String(data.next ?? oldPath);
      if (!safePath(oldPath) || !safePath(newPath)) return json({ error: 'Choose a valid Markdown path.' }, 400);
      if (!canWrite(runtime, user, newPath)) return json({ error: 'A matching Docs warrant is required for the destination.' }, 403);
      const moved = await runtime.pool.query(
        'UPDATE docs_pages SET path=$2,title=COALESCE($3,title),source=COALESCE($4,source),revision=revision+1,updated_at=now() WHERE path=$1 RETURNING path,title,description,source,revision,updated_at',
        [oldPath, newPath, typeof data.title === 'string' ? data.title : null, typeof data.source === 'string' ? data.source : null],
      );
      result = moved.rows[0] ? { ...moved.rows[0], id: newPath, pathname: routeFor(newPath) } : null;
    } else if (op === 'write.doc.versions.get') {
      result = (await runtime.pool.query('SELECT title,description,source,saved_at AS "savedAt" FROM docs_page_versions WHERE path=$1 ORDER BY saved_at DESC', [path])).rows.map((version) => ({
        ...version,
        contentJson: JSON.stringify(mdToDocsVal(version.source)),
      }));
    }
    return json({ data: result });
  },
};

/**
 * Dispatches public Docs endpoints into the configured runtime.
 *
 * @param req Incoming HTTP request.
 * @param cfgSrc Configured Docs instance and schema.
 *
 * @return Endpoint response.
 */
export async function handleDocsRequest(req, cfgSrc) {
  try {
    const runtime = await runtimeLifecycle.get(req, cfgSrc);
    const url = new URL(req.url);
    if (url.pathname === '/api/docs' && req.method === 'GET') return await docsHandlers.read(runtime, req);
    if (url.pathname === '/api/docs/search-index' && req.method === 'GET') return await docsHandlers.search(runtime, req);
    if (url.pathname === '/api/docs' && req.method === 'POST') return await docsHandlers.action(runtime, req);
    if (url.pathname === '/api/docs/auth/check-email') return await checkHostedDocsEmail(req, runtime.pool);
    if (url.pathname === '/api/docs/admin/users') return await docsHandlers.admin(runtime, req);
    return json({ error: 'Docs endpoint not found.' }, 404);
  } catch (err) {
    console.error('[DOCS:REQUEST] Failed to handle Docs request', err instanceof Error ? err.message : 'Unknown error');
    return json({ error: err instanceof Error ? err.message : 'Docs request failed.' }, 500);
  }
}

/**
 * Dispatches permitted Auth endpoints through the configured runtime.
 *
 * @param req Incoming HTTP request.
 * @param cfgSrc Configured Docs instance and schema.
 *
 * @return Authentication response.
 */
export async function handleAuthRequest(req, cfgSrc) {
  if (new URL(req.url).pathname.startsWith('/api/auth/handoff/')) return json({ error: 'Social sign-in is handled by this application.' }, 404);
  try {
    const runtime = await runtimeLifecycle.get(req, cfgSrc);
    if (runtime.authPolicy) {
      const blocked = guardDocsAuthRequest({ path: new URL(req.url).pathname, method: req.method }, runtime.authPolicy, { mailerConfigured: runtime.mailerConfigured });
      if (blocked) return json({ error: blocked.message }, blocked.status);
    }
    return await handleHostedDocsAuthRequest(req, runtime);
  } catch (err) {
    console.error('[DOCS:AUTH] Failed to handle authentication request', err instanceof Error ? err.message : 'Unknown error');
    return json({ error: err instanceof Error ? err.message : 'Authentication is unavailable.' }, 500);
  }
}
