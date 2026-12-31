/**
 * runtime/client/main.jsx
 * Renders the configured Docs workspace, account and administrator controls.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { mdToDocsVal } from '../../dist/lib/lib/index.js';
import { applyHue } from '@terra-symposium/styling';
import { normalizeWarrantTarget, warrantAccess } from '../warrants.mjs';
import { routeFor, buildHostedRoute, resolveHostedRoute } from '../navigation.mjs';

// COMPONENTS
import { ContentEditor, DocsWorkspace } from '../../dist/lib/lib/index.js';
import { EditorComponent } from '../../dist/lib/components/workspace/editor.js';
import { AuthDialog } from '@terra-symposium/auth/docs/dialog';
import { Button, Checkbox, Label } from '@terra-symposium/styling/ui';
import { ErrBoundary as ErrorBoundary } from '@terra-symposium/boundaries/react';
import { DocsSiteSearch } from '../../src/site/src/components/DocsSiteSearch.tsx';
import * as HygieneRegex from '../../src/lib/regex.mjs';

// STYLES
import '@terra-symposium/auth/docs/dialog.css';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '../../dist/lib/utilities.css';
import '../../dist/lib/prose.css';
import './runtime.css';

const cfg = __DOCS_CONFIG__;

/**
 * Loads a JSON response with same-origin credentials and bounded request duration.
 *
 * @param url Relative request target.
 * @param opts Optional Fetch request initialization.
 *
 * @return Parsed server JSON, or a structured request error.
 */
async function requestJson(url, opts = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...opts,
    signal: opts.signal ?? AbortSignal.timeout(20000),
  });
  if (!(response.headers.get('content-type') ?? '').includes('application/json')) throw new Error(`The Docs server returned ${response.status} without JSON.`);
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error ?? `Request failed (${response.status}).`), { status: response.status, payload });
  return payload;
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the signed-in avatar or anonymous account control.
 *
 * @param user The signed-in user or null.
 * @param onClick Opens the account controls.
 *
 * @return Accessible account button.
 */
function AccountAvatar({ user, onClick }) {
  const label = user ? `Account: ${user.name || user.email}` : 'Account';

  return (
    <Button type="button" variant="ghost" className="account-avatar" aria-label={label} title={label} onClick={onClick}>
      {user?.image ? (
        <img src={user.image} alt="" />
      ) : user ? (
        (user?.name || user?.email || '?')
          .split(HygieneRegex.REGEX_S_REGEX())
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase())
          .join('') || '?'
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.5 20c.55-3.6 2.9-5.5 6.5-5.5s5.95 1.9 6.5 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
    </Button>
  );
}

/**
 * Renders one scoped grant using the shared checkbox and associated label.
 *
 * @param id Stable HTML identity shared by the control and label.
 * @param checked Current warrant grant state.
 * @param disabled Whether the warrant cannot be changed.
 * @param onCheckedChange Handler receiving the updated grant state.
 * @param children Visible description of the grant.
 *
 * @return A labeled, keyboard-operable grant control.
 */
function GrantCheckbox({ id, checked, disabled, onCheckedChange, children }) {
  return (
    <Label htmlFor={id}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
      {children}
    </Label>
  );
}

// hygiene-ignore single-use -- A named module-level React component preserves hook state while the parent rerenders.
/**
 * Lists user warrants and controls their scoped grants.
 *
 * @param onBack Returns to the documentation workspace.
 * @param onAccount Opens the account controls.
 * @param user Currently signed-in administrator.
 *
 * @return Administrator interface.
 */
function AdminDashboard({ onBack, onAccount, user }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const sections = useMemo(() => {
    const sectionMap = new Map();
    for (const document of data?.documents ?? []) {
      const [sectionPath, groupPath] = normalizeWarrantTarget(document.path).split('/');
      const section = sectionMap.get(sectionPath) ?? {
        path: sectionPath,
        label: fmtWarrantLabel(sectionPath),
        groups: new Map(),
      };
      if (groupPath) {
        section.groups.set(groupPath, {
          path: `${sectionPath}/${groupPath}`,
          label: fmtWarrantLabel(groupPath),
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
      setErr(cause instanceof Error ? cause.message : 'Could not load administrators.');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function change(userId, warrant, enabled) {
    setBusyKey(`${userId}:${warrant}`);
    setErr('');
    try {
      await requestJson('/api/docs/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, warrant, action: enabled ? 'grant' : 'revoke' }),
      });
      await load();
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : 'Could not update this warrant.');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <p className="eyebrow">{cfg.title}</p>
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
      {err && (
        <p className="auth-error" role="alert">
          {err}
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
                      <GrantCheckbox
                        id={`${user.id}:docs:write`}
                        checked={hasGlobalWrite}
                        disabled={busyKey.startsWith(`${user.id}:`) || user.isAdmin}
                        onCheckedChange={(next) => change(user.id, 'docs:write', next === true)}
                      >
                        Write all documents
                      </GrantCheckbox>
                      <GrantCheckbox
                        id={`${user.id}:docs/read/*`}
                        checked={user.warrants.includes('docs/read/*') || hasGlobalWrite}
                        disabled={busyKey.startsWith(`${user.id}:`) || hasGlobalWrite}
                        onCheckedChange={(next) => change(user.id, 'docs/read/*', next === true)}
                      >
                        Read all documents
                      </GrantCheckbox>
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
                                  <GrantCheckbox
                                    id={`${user.id}:${readWarrant}`}
                                    checked={read.granted}
                                    disabled={!read.managedHere || busyKey === `${user.id}:${readWarrant}`}
                                    onCheckedChange={(next) => change(user.id, readWarrant, next === true)}
                                  >
                                    Read
                                  </GrantCheckbox>
                                  <GrantCheckbox
                                    id={`${user.id}:${writeWarrant}`}
                                    checked={write.granted}
                                    disabled={!write.managedHere || busyKey === `${user.id}:${writeWarrant}`}
                                    onCheckedChange={(next) => change(user.id, writeWarrant, next === true)}
                                  >
                                    Write
                                  </GrantCheckbox>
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
                            <GrantCheckbox
                              id={`${user.id}:${readWarrant}`}
                              checked={read.granted}
                              disabled={!read.managedHere || busyKey === `${user.id}:${readWarrant}`}
                              onCheckedChange={(next) => change(user.id, readWarrant, next === true)}
                            >
                              Read
                            </GrantCheckbox>
                            <GrantCheckbox
                              id={`${user.id}:${writeWarrant}`}
                              checked={write.granted}
                              disabled={!write.managedHere || busyKey === `${user.id}:${writeWarrant}`}
                              onCheckedChange={(next) => change(user.id, writeWarrant, next === true)}
                            >
                              Write
                            </GrantCheckbox>
                          </div>
                        );
                      })}
                    </td>
                    <td>
                      <GrantCheckbox
                        id={`${user.id}:docs:admin`}
                        checked={user.isAdmin}
                        disabled={busyKey === `${user.id}:docs:admin` || user.configuredAdmin}
                        onCheckedChange={(next) => change(user.id, 'docs:admin', next === true)}
                      >
                        docs:admin
                      </GrantCheckbox>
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

/**
 * Formats a persisted navigation slug for its warrant label.
 *
 * @param val Scope slug.
 *
 * @return Human-readable label.
 */
function fmtWarrantLabel(val) {
  return val
    .replace(HygieneRegex.REGEX_D_U_REGEX(), '')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

// hygiene-ignore single-use -- Keep the root React component identity stable for its workspace and authentication hooks.
/**
 * Loads the live instance and routes between documentation and account management.
 *
 *
 * @return The workspace or authentication state.
 */
function App() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isAdminRoute, setAdminRoute] = useState(window.location.pathname === '/admin');

  const load = useCallback(async () => {
    try {
      const result = await requestJson(`/api/docs?path=${encodeURIComponent(window.location.pathname)}`);
      if (result.document) result.document.content = mdToDocsVal(result.document.source ?? '');
      setData(result);
      setErr('');
      return result;
    } catch (cause) {
      if (cause.status === 401 && cause.payload?.authRequired) {
        setData(cause.payload);
        setDialogOpen(cause.payload.workflow !== 'api');
        setErr('');
        return cause.payload;
      }
      throw cause;
    }
  }, []);
  useEffect(() => {
    load().catch((cause) => setErr(cause instanceof Error ? cause.message : 'Documentation could not load.'));
  }, [load]);
  useEffect(() => {
    const update = (event) => {
      // The shared editor emits its optimistic draft before the actual server row has been created.
      if (event instanceof CustomEvent && event.detail?.pendingCreation) return;
      setAdminRoute(window.location.pathname === '/admin');
      load().catch((cause) => setErr(cause.message));
    };
    window.addEventListener('popstate', update);
    window.addEventListener('docs:navigate', update);
    document.addEventListener('docs:navigate', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('docs:navigate', update);
      document.removeEventListener('docs:navigate', update);
    };
  }, [load]);

  useEffect(() => {
    // Auth and Admin render outside DocsWorkspace, which normally owns the palette.
    if (data && !data.authRequired && !isAdminRoute) return;
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const applyRuntimeHue = () => applyHue(cfg.hue ?? null);
    applyRuntimeHue();
    scheme.addEventListener('change', applyRuntimeHue);
    return () => scheme.removeEventListener('change', applyRuntimeHue);
  }, [data, isAdminRoute]);

  // hygiene-ignore single-use -- Call useMemo before conditional returns to maintain hook ordering and the stable workspace host identity.
  const host = useMemo(
    () => ({
      capabilities: {
        read: true,
        write: Boolean(data?.canEdit),
        navigationWrite: Boolean(data?.canEdit),
        reorder: Boolean(data?.canEdit),
        documentReorder: true,
        attachments: false,
        export: true,
        history: Boolean(data?.canEdit),
        publish: false,
      },
      auth: data?.auth,
      rootPath: '/',
      homePath: '/',
      siteTitle: data?.siteTitle ?? cfg.title,
      siteDescription: data?.siteDescription ?? cfg.description,
      hue: data?.hue ?? cfg.hue ?? null,
      routePath: routeFor,
      buildRoute: (tree, branch, leaf) => buildHostedRoute(data?.tree ?? [], tree, branch, leaf),
      resolveRoute: (val) => resolveHostedRoute(val, data?.tree ?? []),
      async invoke(op, input) {
        try {
          const result = await requestJson('/api/docs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, input }) });
          if (typeof result.data?.source === 'string') result.data.content = mdToDocsVal(result.data.source);
          // Keep the active hosted document authoritative after an actual committed save.
          // Otherwise a parent re-render feeds the old draft props back into the editor after dirty clears.
          if (op === 'write.doc.save' && result.data?.path) {
            const saved = result.data;
            setData((curr) =>
              curr?.document?.path === saved.path
                ? {
                    ...curr,
                    document: { ...curr.document, ...saved, updatedAt: saved.updatedAt ?? saved.updated_at ?? curr.document.updatedAt },
                  }
                : curr,
            );
          }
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
        <h1>Sign in to {data.siteTitle ?? cfg.title}</h1>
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
            <p>{data ? 'Sign in with an administrator account to manage warrants.' : err}</p>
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
        <h1>{err ? 'Documentation is unavailable' : 'Loading documentation…'}</h1>
        {err && <p role="alert">{err}</p>}
      </main>
    );

  return (
    <>
      <DocsWorkspace
        variant="hosted"
        host={host}
        tree={data.tree}
        pathname={window.location.href}
        permission={data.canEdit ? 'write' : 'read'}
        mode="view"
        staticContent={!data.canEdit}
        title={data.document?.title ?? data.siteTitle}
        description={data.document?.description ?? data.siteDescription}
        content={data.document?.content ?? mdToDocsVal(data.document?.source ?? '')}
        source={data.document?.source ?? ''}
        path={data.document?.path}
        updatedAt={data.document?.updatedAt}
        userData={data.user}
        onUserClick={() => setDialogOpen(true)}
      />
      <DocsSiteSearch key={data.user?.id ?? 'anonymous'} indexUrl="/api/docs/search-index" />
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

createRoot(document.getElementById('root')).render(
  <ErrorBoundary name="Docs runtime">
    <EditorComponent.Provider value={ContentEditor}>
      <App />
    </EditorComponent.Provider>
  </ErrorBoundary>,
);
