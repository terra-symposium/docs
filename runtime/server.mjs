import { checkTerraAuthEmail, completeTerraAuthHandoff, createTerraAuth, startTerraAuthHandoff, TERRA_AUTH_BROKER_URL } from '@terra-symposium/auth/server';
import { mdToDocsVal } from '../dist/lib/lib/docs/markdown-model.js';
import { hasWarrant, normalizeWarrantTarget, parseWarrant } from './warrants.mjs';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
let runtimePromise;

const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });

function safePath(value) {
  return typeof value === 'string' && /^(?:index|[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)\.mdx?$/u.test(value);
}

function pagePathFromUrl(value) {
  const slug = decodeURIComponent(new URL(value, 'http://docs.local').pathname).replace(/^\/+|\/+$/gu, '');
  return slug ? `${slug}/index.md` : 'index.md';
}

function routeFor(path) {
  return path === 'index.md' ? '/' : `/${path.replace(/(?:\/index)?\.mdx?$/u, '')}/`;
}

function parseOrigin(request, config) {
  const configured = config.auth?.baseURL || process.env.BETTER_AUTH_URL;
  if (configured) return configured.replace(/\/$/u, '');
  return new URL(request.url).origin;
}

export { hasWarrant };

function canRead(runtime, user, path) {
  return runtime.config.auth?.readAccess !== 'warrants' || Boolean(user && (isAdmin(user, runtime.adminEmails) || hasWarrant(user.warrants ?? [], path, 'read')));
}

function isAdmin(user, adminEmails) {
  const email = String(user?.email ?? '')
    .trim()
    .toLowerCase();
  return user?.warrants?.includes('docs:admin') || adminEmails.includes(email);
}

function smtpDelivery() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, BREVO_SMTP_KEY } = process.env;
  const host = SMTP_HOST || (BREVO_SMTP_KEY ? 'smtp-relay.sendinblue.com' : '');
  const port = SMTP_PORT || (BREVO_SMTP_KEY ? '587' : '');
  const user = SMTP_USER || (BREVO_SMTP_KEY ? 'it@terrasymposium.com' : '');
  const password = SMTP_PASSWORD || BREVO_SMTP_KEY;
  if (!host || !port || !user || !password) return undefined;
  return async ({ email, otp }) => {
    const { default: nodemailer } = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: Number(port) === 465,
      auth: { user, pass: password },
    });
    await transport.sendMail({
      from: SMTP_FROM || 'Terra Symposium <kai@terrasymposium.com>',
      to: email,
      subject: 'Your Julianna verification code',
      text: `Your verification code is ${otp}. It expires shortly.`,
    });
  };
}

async function createRuntime(configSource, request) {
  const config = configSource?.config ?? configSource ?? {};
  const schema = configSource?.schema;
  if (typeof schema !== 'string') throw new Error('The Docs instance must provide its database schema.');
  const databaseEnvironmentVariables = [
    ...new Set(
      [
        config.database?.environmentVariable,
        ...(Array.isArray(config.database?.fallbackEnvironmentVariables) ? config.database.fallbackEnvironmentVariables : []),
        'NETLIFY_DB_URL',
        'NETLIFY_DATABASE_URL',
        'DATABASE_URL',
      ].filter((name) => typeof name === 'string' && /^[A-Z][A-Z0-9_]*$/u.test(name)),
    ),
  ];
  const databaseUrl = databaseEnvironmentVariables.map((name) => process.env[name]).find(Boolean);
  if (!databaseUrl) throw new Error(`Set ${databaseEnvironmentVariables.join(' or ')} to the hosted PostgreSQL database.`);
  if (process.env.DOCS_INSTANCE_LOCAL === '1' && !['localhost', '127.0.0.1', '::1'].includes(new URL(databaseUrl).hostname)) {
    throw new Error('Local Docs development refuses a non-local database connection.');
  }
  const pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 15000 });
  pool.on('error', (error) => console.error('[DOCS:DB] PostgreSQL pool error', error.message));
  const database = await pool.connect();
  try {
    await database.query('BEGIN');
    await database.query("SELECT pg_advisory_xact_lock(hashtext('terra-docs-runtime-schema'))");
    await database.query(schema);
    await database.query('COMMIT');
  } catch (error) {
    await database.query('ROLLBACK');
    throw error;
  } finally {
    database.release();
  }
  await pool.query(
    `INSERT INTO docs_runtime_secrets(name,value) VALUES('better_auth_secret',$1)
     ON CONFLICT(name) DO NOTHING`,
    [randomBytes(48).toString('base64url')],
  );
  const secretRow = await pool.query("SELECT value FROM docs_runtime_secrets WHERE name='better_auth_secret'");
  const secret = secretRow.rows[0].value;
  const adminEmails = (config.auth?.adminEmails ?? []).map((email) => String(email).trim().toLowerCase());
  const sendVerificationOTP = smtpDelivery();
  const brokerURL = TERRA_AUTH_BROKER_URL;
  const allowedProviders = Array.isArray(config.auth?.providers) ? config.auth.providers.filter((provider) => ['google', 'microsoft'].includes(provider)) : [];
  let brokerProviders = {};
  try {
    const response = await fetch(new URL('/api/auth/terra-handoff/providers', brokerURL), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) brokerProviders = (await response.json()).providers ?? {};
  } catch {
    // Keep the public Docs site available when the central sign-in host is unreachable.
  }
  const providerIds = Object.fromEntries(
    allowedProviders.filter((provider) => typeof brokerProviders[provider] === 'string' && brokerProviders[provider]).map((provider) => [provider, brokerProviders[provider]]),
  );
  const providers = {
    google: Boolean(providerIds.google),
    microsoft: Boolean(providerIds.microsoft),
    emailSignup: Boolean(sendVerificationOTP),
  };
  const origin = parseOrigin(request, config);
  const auth = createTerraAuth({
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
            const email = String(user.email ?? '')
              .trim()
              .toLowerCase();
            if (adminEmails.includes(email)) {
              await pool.query('UPDATE "user" SET warrants = array_append(warrants, $1) WHERE id = $2 AND NOT ($1 = ANY(warrants))', ['docs:admin', user.id]);
            }
          },
        },
      },
    },
  });
  const pageCount = await pool.query('SELECT count(*)::int AS count FROM docs_pages');
  if (pageCount.rows[0].count === 0) {
    const home = config.homePage ?? {};
    await pool.query('INSERT INTO docs_pages(path,title,description,source,hue) VALUES($1,$2,$3,$4,$5) ON CONFLICT(path) DO NOTHING', [
      'index.md',
      home.title || config.title || 'Documentation',
      home.description || config.description || '',
      home.source || '## Welcome\n\nAdd guides and reference pages from the Docs workspace.',
      Number(config.hue) || null,
    ]);
  }
  return { config, pool, auth, adminEmails, providers, brokerURL, providerIds, secret };
}

function runtimeFor(request, configSource) {
  if (!configSource) throw new Error('Pass a Docs instance config and schema to the hosted runtime.');
  runtimePromise ??= createRuntime(configSource, request);
  return runtimePromise;
}

async function currentUser(runtime, request) {
  const session = await runtime.auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) return null;
  const result = await runtime.pool.query('SELECT id, name, email, image, warrants FROM "user" WHERE id = $1', [session.user.id]);
  const user = result.rows[0];
  if (!user) return null;
  user.warrants ??= [];
  const email = String(user.email).trim().toLowerCase();
  if (runtime.adminEmails.includes(email) && !user.warrants.includes('docs:admin')) {
    user.warrants = [...user.warrants, 'docs:admin'];
    await runtime.pool.query('UPDATE "user" SET warrants = $1 WHERE id = $2', [user.warrants, user.id]);
  }
  return user;
}

async function pages(runtime) {
  const result = await runtime.pool.query('SELECT path, title, description, source, hue, revision, updated_at FROM docs_pages ORDER BY position, path');
  return result.rows;
}

function treeFor(runtime, rows, user) {
  const visibleRows = rows.filter((page) => canRead(runtime, user, page.path));
  return [
    {
      type: 'branch',
      origName: 'pages',
      title: 'Pages',
      path: 'pages',
      hue: 165,
      children: visibleRows.map((page) => ({
        type: 'leaf',
        origName: page.path,
        path: page.path,
        title: page.title,
        description: page.description,
        url: routeFor(page.path),
        permission: user && (isAdmin(user, runtime.adminEmails) || hasWarrant(user.warrants ?? [], page.path, 'write')) ? 'write' : 'read',
      })),
    },
  ];
}

async function doc(runtime, path) {
  if (!safePath(path)) return null;
  const result = await runtime.pool.query('SELECT path, title, description, source, hue, revision, updated_at FROM docs_pages WHERE path = $1', [path]);
  const page = result.rows[0];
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

async function requireSession(runtime, request) {
  const user = await currentUser(runtime, request);
  return user ? { user } : { response: json({ error: 'Sign in to continue.' }, 401) };
}

async function requireAdmin(runtime, request) {
  const result = await requireSession(runtime, request);
  if (result.response) return result;
  return isAdmin(result.user, runtime.adminEmails) ? result : { response: json({ error: 'The docs:admin warrant is required.' }, 403) };
}

async function handleRead(runtime, request) {
  const user = await currentUser(runtime, request);
  const allPages = await pages(runtime);
  const url = new URL(request.url);
  const requested = url.searchParams.get('path') || '/';
  const path = requested.endsWith('.md') || requested.endsWith('.mdx') ? requested : pagePathFromUrl(requested);
  const document = (await doc(runtime, path)) || (path === 'index.md' ? await doc(runtime, allPages[0]?.path) : null);
  if (document && !canRead(runtime, user, document.path)) return json({ error: 'Document not found.' }, 404);
  const editable = Boolean(user && document && (isAdmin(user, runtime.adminEmails) || hasWarrant(user.warrants, document.path, 'write')));
  return json({
    tree: treeFor(runtime, allPages, user),
    document,
    canEdit: editable,
    canAdmin: Boolean(user && isAdmin(user, runtime.adminEmails)),
    user: user ? { id: user.id, name: user.name, email: user.email, image: user.image } : null,
    providers: runtime.providers,
    siteTitle: runtime.config.title,
    siteDescription: runtime.config.description,
    hue: runtime.config.hue,
  });
}

async function handleAdmin(runtime, request) {
  const admin = await requireAdmin(runtime, request);
  if (admin.response) return admin.response;
  if (request.method === 'GET') {
    const [users, documents] = await Promise.all([runtime.pool.query('SELECT id, name, email, image, warrants FROM "user" ORDER BY lower(email)'), pages(runtime)]);
    const configuredAdmins = new Set(runtime.adminEmails);
    return json({
      users: users.rows.map((user) => ({
        ...user,
        isAdmin: isAdmin(user, runtime.adminEmails),
        configuredAdmin: configuredAdmins.has(String(user.email ?? '').toLowerCase()),
      })),
      documents: documents.map(({ path, title }) => ({ path, title })),
    });
  }
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  const input = await request.json();
  const subjectId = String(input.userId ?? '');
  const warrant = String(input.warrant ?? '');
  const action = input.action;
  const permitted =
    warrant === 'docs:admin' ||
    warrant === 'docs:write' ||
    warrant === 'docs/*' ||
    warrant === 'docs/read/*' ||
    warrant === 'docs/write/*' ||
    /^docs\/(?:read|write)\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/u.test(warrant);
  if (!subjectId || !permitted || !['grant', 'revoke'].includes(action)) return json({ error: 'Invalid warrant update.' }, 400);
  if (action === 'revoke' && warrant === 'docs:admin') {
    const database = await runtime.pool.connect();
    try {
      await database.query('BEGIN');
      await database.query("SELECT pg_advisory_xact_lock(hashtext('terra-docs-admin-warrants'))");
      const target = await database.query('SELECT email,warrants FROM "user" WHERE id = $1 FOR UPDATE', [subjectId]);
      if (!target.rows[0]) {
        await database.query('ROLLBACK');
        return json({ error: 'User not found.' }, 404);
      }
      const targetEmail = String(target.rows[0].email ?? '').toLowerCase();
      const targetIsAdmin = target.rows[0].warrants?.includes('docs:admin') || runtime.adminEmails.includes(targetEmail);
      if (targetIsAdmin) {
        const count = await database.query('SELECT count(*)::int AS count FROM "user" WHERE $1 = ANY(warrants) OR lower(email) = ANY($2::text[])', ['docs:admin', runtime.adminEmails]);
        if (runtime.adminEmails.includes(targetEmail) || count.rows[0].count <= 1) {
          await database.query('ROLLBACK');
          return json({ error: 'At least one administrator must retain access.' }, 409);
        }
      }
      const updated = await database.query('UPDATE "user" SET warrants = array_remove(warrants, $2), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [subjectId, warrant]);
      await database.query('COMMIT');
      return json({ user: updated.rows[0] });
    } catch (error) {
      await database.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      database.release();
    }
  }
  const value =
    action === 'grant'
      ? 'UPDATE "user" SET warrants = CASE WHEN $2 = ANY(warrants) THEN warrants ELSE array_append(warrants, $2) END, "updatedAt" = now() WHERE id = $1 RETURNING id, warrants'
      : 'UPDATE "user" SET warrants = array_remove(warrants, $2), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants';
  let updated;
  if (action === 'revoke' && warrant.startsWith('docs/write/')) {
    const current = await runtime.pool.query('SELECT warrants FROM "user" WHERE id = $1', [subjectId]);
    if (!current.rows[0]) return json({ error: 'User not found.' }, 404);
    const target = normalizeWarrantTarget(warrant.slice('docs/write/'.length));
    const warrants = (current.rows[0].warrants ?? []).filter((existing) => {
      const rule = parseWarrant(existing);
      return !(rule?.permission === 'write' && !rule.global && rule.target === target);
    });
    updated = await runtime.pool.query('UPDATE "user" SET warrants = $2, "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [subjectId, warrants]);
  } else if (action === 'revoke' && warrant === 'docs:write') {
    updated = await runtime.pool.query('UPDATE "user" SET warrants = array_remove(array_remove(array_remove(warrants, $2), $3), $4), "updatedAt" = now() WHERE id = $1 RETURNING id, warrants', [
      subjectId,
      'docs:write',
      'docs/*',
      'docs/write/*',
    ]);
  } else {
    updated = await runtime.pool.query(value, [subjectId, warrant]);
  }
  return updated.rows[0] ? json({ user: updated.rows[0] }) : json({ error: 'User not found.' }, 404);
}

async function handleEmailCheck(runtime, request) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  const input = await request.json();
  const email = String(input.email ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
  return json(await checkTerraAuthEmail(runtime.pool, email));
}

async function handleAction(runtime, request) {
  const body = await request.json();
  const { op, input = {} } = body;
  const data = input && typeof input === 'object' ? input : {};
  const readOnly = new Set(['read.doc.list', 'read.doc.get', 'read.doc.attachments', 'read.doc.resolvePath', 'read.util.pathname', 'read.util.node', 'read.source.body', 'read.tsdocs']);
  if (!readOnly.has(op) && !String(op).startsWith('write.')) return json({ error: 'Unsupported Docs operation.' }, 400);
  let user = null;
  if (String(op).startsWith('write.')) {
    const auth = await requireSession(runtime, request);
    if (auth.response) return auth.response;
    user = auth.user;
  } else if (runtime.config.auth?.readAccess === 'warrants') {
    user = await currentUser(runtime, request);
  }
  const path = String(data.path ?? data.id ?? '');
  const authorizationPath = op === 'write.doc.commit' ? String(data.cur ?? '') : path;
  if (String(op).startsWith('write.') && !isAdmin(user, runtime.adminEmails) && !hasWarrant(user.warrants, authorizationPath, 'write'))
    return json({ error: 'A matching Docs warrant is required.' }, 403);
  let result = null;
  if (op === 'read.doc.list') result = data.type === 'nav' ? treeFor(runtime, await pages(runtime), user) : [];
  else if (op === 'read.doc.get') {
    const document = await doc(runtime, path);
    if (document && !canRead(runtime, user, document.path)) return json({ error: 'Document not found.' }, 404);
    result = document;
  } else if (op === 'read.doc.attachments') result = Array.isArray(data.paths) ? Object.fromEntries(data.paths.map((name) => [name, []])) : [];
  else if (op === 'read.doc.resolvePath') {
    const title =
      String(data.title ?? 'Untitled')
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, '-')
        .replace(/^-|-$/gu, '') || 'untitled';
    const parent = String(data.path ?? '').replace(/^\/+|\/+$/gu, '');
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
    const source = typeof data.source === 'string' ? data.source : (old?.source ?? '');
    const title =
      typeof data.title === 'string'
        ? data.title
        : (old?.title ??
          path
            .split('/')
            .at(-1)
            .replace(/\.mdx?$/u, ''));
    const description = typeof data.description === 'string' ? data.description : (old?.description ?? '');
    if (!source.trim() || source.length > 1_000_000) return json({ error: 'Document content must contain 1 to 1,000,000 characters.' }, 400);
    if (old) await runtime.pool.query('INSERT INTO docs_page_versions(path,title,description,source) VALUES($1,$2,$3,$4)', [path, old.title, old.description, old.source]);
    const saved = await runtime.pool.query(
      'INSERT INTO docs_pages(path,title,description,source,revision,updated_at) VALUES($1,$2,$3,$4,1,now()) ON CONFLICT(path) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, source=EXCLUDED.source, revision=docs_pages.revision+1, updated_at=now() RETURNING path,title,description,source,revision,updated_at',
      [path, title, description, source],
    );
    const row = saved.rows[0];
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
    if (!isAdmin(user, runtime.adminEmails) && !hasWarrant(user.warrants, newPath)) return json({ error: 'A matching Docs warrant is required for the destination.' }, 403);
    const moved = await runtime.pool.query(
      'UPDATE docs_pages SET path=$2,title=COALESCE($3,title),source=COALESCE($4,source),revision=revision+1,updated_at=now() WHERE path=$1 RETURNING path,title,description,source,revision,updated_at',
      [oldPath, newPath, typeof data.title === 'string' ? data.title : null, typeof data.source === 'string' ? data.source : null],
    );
    result = moved.rows[0] ? { ...moved.rows[0], id: newPath, pathname: routeFor(newPath) } : null;
  } else if (op === 'write.doc.versions.get') {
    const versions = await runtime.pool.query('SELECT title,description,source,saved_at AS "savedAt" FROM docs_page_versions WHERE path=$1 ORDER BY saved_at DESC', [path]);
    result = versions.rows;
  }
  return json({ data: result });
}

export async function handleDocsRequest(request, configSource) {
  try {
    const runtime = await runtimeFor(request, configSource);
    const url = new URL(request.url);
    if (url.pathname === '/api/docs' && request.method === 'GET') return await handleRead(runtime, request);
    if (url.pathname === '/api/docs' && request.method === 'POST') return await handleAction(runtime, request);
    if (url.pathname === '/api/docs/auth/check-email') return await handleEmailCheck(runtime, request);
    if (url.pathname === '/api/docs/admin/users') return await handleAdmin(runtime, request);
    return json({ error: 'Docs endpoint not found.' }, 404);
  } catch (error) {
    console.error('[DOCS:REQUEST] Failed to handle Docs request', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: error instanceof Error ? error.message : 'Docs request failed.' }, 500);
  }
}

export async function handleAuthRequest(request, configSource) {
  try {
    const runtime = await runtimeFor(request, configSource);
    const url = new URL(request.url);
    if (url.pathname === '/api/auth/handoff/start') {
      return await startTerraAuthHandoff(request, {
        database: runtime.pool,
        client: runtime.config.auth?.client || 'julianna',
        brokerURL: runtime.brokerURL,
        providers: Object.keys(runtime.providerIds),
      });
    }
    if (url.pathname === '/api/auth/handoff/callback') {
      return await completeTerraAuthHandoff(request, {
        auth: runtime.auth,
        database: runtime.pool,
        secret: runtime.secret,
        client: runtime.config.auth?.client || 'julianna',
        brokerURL: runtime.brokerURL,
        providers: Object.keys(runtime.providerIds),
      });
    }
    if (!url.pathname.startsWith('/api/auth/')) url.pathname = `/api/auth${url.pathname.replace(/^\/.+?\//u, '/')}`;
    return await runtime.auth.handler(new Request(url, request));
  } catch (error) {
    console.error('[DOCS:AUTH] Failed to handle authentication request', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: error instanceof Error ? error.message : 'Authentication is unavailable.' }, 500);
  }
}
