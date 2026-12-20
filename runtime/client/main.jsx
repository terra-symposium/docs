import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocsWorkspace, mdToDocsVal } from '../../dist/lib/lib/index.js';
import { AuthDialog } from '@terra-symposium/auth/docs/dialog';
import '@terra-symposium/auth/docs/dialog.css';
import { Button } from '@terra-symposium/styling/ui';
import { normalizeWarrantTarget, warrantAccess } from '../warrants.mjs';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '../../dist/lib/utilities.css';
import '../../dist/lib/prose.css';
import './runtime.css';

const config = __DOCS_CONFIG__;

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    signal: options.signal ?? AbortSignal.timeout(20000),
  });
  const type = response.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new Error(`The Docs server returned ${response.status} without JSON.`);
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error ?? `Request failed (${response.status}).`), { status: response.status, payload });
  return payload;
}

function AccountAvatar({ user, onClick }) {
  const label = user ? `Account: ${user.name || user.email}` : 'Account';
  const initials =
    (user?.name || user?.email || '?')
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?';

  return (
    <Button type="button" variant="ghost" className="account-avatar" aria-label={label} title={label} onClick={onClick}>
      {user?.image ? (
        <img src={user.image} alt="" />
      ) : user ? (
        initials
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.5 20c.55-3.6 2.9-5.5 6.5-5.5s5.95 1.9 6.5 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
    </Button>
  );
}

function AdminDashboard({ onBack, onAccount, user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const sections = useMemo(() => {
    const sectionMap = new Map();
    for (const document of data?.documents ?? []) {
      const [sectionPath, groupPath] = normalizeWarrantTarget(document.path).split('/');
      const section = sectionMap.get(sectionPath) ?? {
        path: sectionPath,
        label: formatWarrantLabel(sectionPath),
        groups: new Map(),
      };
      if (groupPath) {
        section.groups.set(groupPath, {
          path: `${sectionPath}/${groupPath}`,
          label: formatWarrantLabel(groupPath),
        });
      }
      sectionMap.set(sectionPath, section);
    }
    return [...sectionMap.values()].map((section) => ({ ...section, groups: [...section.groups.values()] }));
  }, [data?.documents]);

  const load = useCallback(async () => {
    try {
      setData(await requestJson('/api/docs/admin/users'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load administrators.');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function change(userId, warrant, enabled) {
    const key = `${userId}:${warrant}`;
    setBusyKey(key);
    setError('');
    try {
      await requestJson('/api/docs/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, warrant, action: enabled ? 'grant' : 'revoke' }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this warrant.');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <p className="eyebrow">{config.title}</p>
          <h1>Admin dashboard</h1>
          <p>Manage Docs warrants for registered users.</p>
        </div>
        <div className="admin-header-actions">
          <AccountAvatar user={user} onClick={onAccount} />
          <Button variant="outline" onClick={onBack}>
            Back to docs
          </Button>
        </div>
      </header>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {!data ? (
        <p>Loading users…</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Docs access</th>
                <th>Administrator</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => {
                const hasGlobalWrite = user.isAdmin || user.warrants.some((w) => ['docs:admin', 'docs:write', 'docs/*', 'docs/write/*'].includes(w));
                return (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name || user.email}</strong>
                      <span>{user.email}</span>
                    </td>
                    <td>
                      <label>
                        <input
                          type="checkbox"
                          checked={hasGlobalWrite}
                          disabled={busyKey.startsWith(`${user.id}:`) || user.isAdmin}
                          onChange={(event) => change(user.id, 'docs:write', event.target.checked)}
                        />{' '}
                        Write all documents
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={user.warrants.includes('docs/read/*') || hasGlobalWrite}
                          disabled={busyKey.startsWith(`${user.id}:`) || hasGlobalWrite}
                          onChange={(event) => change(user.id, 'docs/read/*', event.target.checked)}
                        />{' '}
                        Read all documents
                      </label>
                      <details className="admin-scope-list">
                        <summary>Sections and groups</summary>
                        {sections.map((section) => (
                          <div className="admin-scope-section" key={section.path}>
                            {[{ ...section, kind: 'Section' }, ...section.groups.map((group) => ({ ...group, kind: 'Group' }))].map((scope) => {
                              const readWarrant = `docs/read/${scope.path}`;
                              const writeWarrant = `docs/write/${scope.path}`;
                              const read = warrantAccess(user.warrants, 'read', scope.path);
                              const write = warrantAccess(user.warrants, 'write', scope.path);
                              return (
                                <div className={`document-grant scope-grant${scope.kind === 'Group' ? ' scope-grant-nested' : ''}`} key={scope.path}>
                                  <strong>
                                    {scope.kind}: {scope.label}
                                  </strong>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={read.granted}
                                      disabled={!read.managedHere || busyKey === `${user.id}:${readWarrant}`}
                                      onChange={(event) => change(user.id, readWarrant, event.target.checked)}
                                    />{' '}
                                    Read
                                  </label>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={write.granted}
                                      disabled={!write.managedHere || busyKey === `${user.id}:${writeWarrant}`}
                                      onChange={(event) => change(user.id, writeWarrant, event.target.checked)}
                                    />{' '}
                                    Write
                                  </label>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </details>
                      {data.documents.map((document) => {
                        const resource = normalizeWarrantTarget(document.path);
                        if (resource.split('/').length <= 2) return null;
                        const readWarrant = `docs/read/${resource}`;
                        const writeWarrant = `docs/write/${resource}`;
                        const read = warrantAccess(user.warrants, 'read', resource);
                        const write = warrantAccess(user.warrants, 'write', resource);
                        return (
                          <div className="document-grant" key={writeWarrant}>
                            <strong>{document.title}</strong>
                            <label>
                              <input
                                type="checkbox"
                                checked={read.granted}
                                disabled={!read.managedHere || busyKey === `${user.id}:${readWarrant}`}
                                onChange={(event) => change(user.id, readWarrant, event.target.checked)}
                              />{' '}
                              Read
                            </label>
                            <label>
                              <input
                                type="checkbox"
                                checked={write.granted}
                                disabled={!write.managedHere || busyKey === `${user.id}:${writeWarrant}`}
                                onChange={(event) => change(user.id, writeWarrant, event.target.checked)}
                              />{' '}
                              Write
                            </label>
                          </div>
                        );
                      })}
                    </td>
                    <td>
                      <label>
                        <input
                          type="checkbox"
                          checked={user.isAdmin}
                          disabled={busyKey === `${user.id}:docs:admin` || user.configuredAdmin}
                          onChange={(event) => change(user.id, 'docs:admin', event.target.checked)}
                        />{' '}
                        docs:admin
                      </label>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function formatWarrantLabel(value) {
  return value
    .replace(/^\d+-/u, '')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isAdminRoute, setAdminRoute] = useState(window.location.pathname === '/admin');

  const load = useCallback(async () => {
    try {
      const result = await requestJson(`/api/docs?path=${encodeURIComponent(window.location.pathname)}`);
      if (result.document) result.document.content = mdToDocsVal(result.document.source ?? '');
      setData(result);
      setError('');
      return result;
    } catch (cause) {
      if (cause.status === 401 && cause.payload?.authRequired) {
        setData(cause.payload);
        setDialogOpen(cause.payload.workflow !== 'api');
        setError('');
        return cause.payload;
      }
      throw cause;
    }
  }, []);
  useEffect(() => {
    load().catch((cause) => setError(cause instanceof Error ? cause.message : 'Documentation could not load.'));
  }, [load]);
  useEffect(() => {
    const update = () => {
      setAdminRoute(window.location.pathname === '/admin');
      load().catch((cause) => setError(cause.message));
    };
    window.addEventListener('popstate', update);
    window.addEventListener('docs:navigate', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('docs:navigate', update);
    };
  }, [load]);

  const host = useMemo(
    () => ({
      capabilities: {
        read: true,
        write: Boolean(data?.canEdit),
        navigationWrite: Boolean(data?.canEdit),
        reorder: Boolean(data?.canEdit),
        attachments: false,
        export: true,
        history: Boolean(data?.canEdit),
        publish: false,
      },
      rootPath: '/',
      homePath: '/',
      siteTitle: data?.siteTitle ?? config.title,
      siteDescription: data?.siteDescription ?? config.description,
      routePath: (path) => (path === 'index.md' ? '/' : `/${String(path).replace(/(?:\/index)?\.mdx?$/u, '')}/`),
      buildRoute: (_tree, _branch, leaf) => data?.tree?.[0]?.children?.find((item) => item.origName === leaf)?.url ?? '/',
      resolveRoute: (value) => {
        const url = new URL(value, window.location.origin);
        const leaf = data?.tree?.[0]?.children?.find((item) => item.url === url.pathname);
        return { treeId: 'pages', branchId: 'pages', ...(leaf ? { leafId: leaf.origName } : {}), targetId: leaf?.origName ?? 'pages', pathname: `${url.pathname}${url.search}${url.hash}` };
      },
      async invoke(op, input) {
        try {
          const result = await requestJson('/api/docs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, input }) });
          if (result.data?.source) result.data.content = mdToDocsVal(result.data.source);
          return result;
        } catch (cause) {
          return { error: cause instanceof Error ? cause.message : 'Docs request failed.' };
        }
      },
      async loadDraft(path) {
        try {
          const result = await requestJson(`/api/docs?path=${encodeURIComponent(path)}`);
          if (result.document?.source) result.document.content = mdToDocsVal(result.document.source);
          return result.document;
        } catch {
          return null;
        }
      },
    }),
    [data],
  );
  const socialProviders = ['google', 'microsoft'].filter((provider) => data?.providers?.[provider]);

  if (data?.authRequired)
    return (
      <main className="error-page">
        <h1>Sign in to {data.siteTitle ?? config.title}</h1>
        {data.workflow === 'api' ? (
          <p>Sign in through this site's authentication client to continue.</p>
        ) : (
          <>
            <Button type="button" onClick={() => setDialogOpen(true)}>
              Sign in
            </Button>
            <AuthDialog
              open={dialogOpen}
              user={null}
              providers={socialProviders}
              socialMode={data.socialMode}
              emailPasswordEnabled={data.emailPasswordEnabled}
              onClose={() => setDialogOpen(false)}
              onChange={load}
            />
          </>
        )}
      </main>
    );

  if (isAdminRoute)
    return (
      <>
        {data?.canAdmin ? (
          <AdminDashboard
            user={data.user}
            onAccount={() => setDialogOpen(true)}
            onBack={() => {
              history.pushState({}, '', '/');
              setAdminRoute(false);
              load();
            }}
          />
        ) : (
          <main className="error-page">
            <h1>Administrator access required</h1>
            <p>{data ? 'Sign in with an administrator account to manage warrants.' : error}</p>
            <AccountAvatar user={data?.user} onClick={() => setDialogOpen(true)} />
          </main>
        )}
        {data?.workflow !== 'api' && (
          <AuthDialog
            open={dialogOpen}
            user={data?.user ? { ...data.user, canAdmin: data.canAdmin } : null}
            providers={socialProviders}
            socialMode={data?.socialMode}
            emailPasswordEnabled={data?.emailPasswordEnabled}
            onClose={() => setDialogOpen(false)}
            onChange={load}
          />
        )}
      </>
    );
  if (!data)
    return (
      <main className="error-page">
        <h1>{error ? 'Documentation is unavailable' : 'Loading documentation…'}</h1>
        {error && <p role="alert">{error}</p>}
      </main>
    );

  return (
    <>
      <DocsWorkspace
        host={host}
        tree={data.tree}
        pathname={window.location.href}
        permission={data.canEdit ? 'write' : 'read'}
        mode={data.canEdit ? 'edit' : 'view'}
        staticContent={!data.canEdit}
        title={data.document?.title ?? data.siteTitle}
        description={data.document?.description ?? data.siteDescription}
        content={mdToDocsVal(data.document?.source ?? '')}
        source={data.document?.source ?? ''}
        path={data.document?.path}
        updatedAt={data.document?.updatedAt}
        userData={data.user}
        onUserClick={() => setDialogOpen(true)}
      />
      {data.workflow !== 'api' && (
        <AuthDialog
          open={dialogOpen}
          user={data.user ? { ...data.user, canAdmin: data.canAdmin } : null}
          providers={socialProviders}
          socialMode={data.socialMode}
          emailPasswordEnabled={data.emailPasswordEnabled}
          onClose={() => setDialogOpen(false)}
          onChange={load}
        />
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
