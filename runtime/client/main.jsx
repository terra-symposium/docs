import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocsWorkspace, mdToDocsVal } from '../../dist/lib/lib/index.js';
import { AUTH_SUBMIT_CLASS, AuthCodeField, AuthField, AuthForm, AuthLinkButton, AuthMessage, AuthSocialButtons, AuthSubmitButton } from '@terra-symposium/auth/ui';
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
  if (!response.ok) throw new Error(payload.error ?? `Request failed (${response.status}).`);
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

function AuthDialog({ open, user, providers = [], onClose, onChange }) {
  const [flow, setFlow] = useState('email');
  const [mode, setMode] = useState('sign-in');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [mfaMethod, setMfaMethod] = useState('totp');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setInfo('');
    setFlow(user ? 'account' : 'email');
    setMode('sign-in');
    setPassword('');
    setConfirmPassword('');
    setOtp('');
  }, [open, user]);

  async function checkEmail() {
    return requestJson('/api/docs/auth/check-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
  }

  async function advanceEmail(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const account = await checkEmail();
      if (mode === 'sign-in') {
        if (!account.exists) {
          setMode('sign-up');
          setInfo('No account is associated with this email. Create an account to continue.');
          return;
        }
        if (!account.hasPassword) {
          setInfo('This account uses Google or Microsoft sign-in. Choose your provider below.');
          return;
        }
        setFlow('enter');
        return;
      }
      if (account.exists && account.isVerified) {
        setMode('sign-in');
        setInfo('An account already exists. Sign in to continue.');
        return;
      }
      setFlow('sign-up');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not check this email.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (flow === 'email') {
      await advanceEmail(event);
      return;
    }
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (flow === 'verify') {
        await requestJson('/api/auth/email-otp/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp }),
        });
        const signedIn = await requestJson('/api/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, callbackURL: window.location.href }),
        });
        if (signedIn.twoFactorRedirect) {
          setFlow('mfa');
          return;
        }
        await onChange();
        onClose();
        return;
      }
      if (flow === 'mfa') {
        const endpoint = mfaMethod === 'backup' ? 'verify-backup-code' : 'verify-totp';
        await requestJson(`/api/auth/two-factor/${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: otp }),
        });
        await onChange();
        onClose();
        return;
      }
      if (flow === 'sign-up') {
        await requestJson('/api/auth/sign-up/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `${firstName} ${lastName}`.trim(),
            firstName,
            lastName,
            email,
            password,
            callbackURL: window.location.href,
          }),
        });
        await requestJson('/api/auth/email-otp/send-verification-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, type: 'email-verification' }),
        });
        setFlow('verify');
        setInfo(`Enter the verification code sent to ${email}.`);
        return;
      }
      if (flow === 'forgot') {
        await requestJson('/api/auth/email-otp/send-verification-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, type: 'forget-password' }),
        });
        setFlow('reset');
        setInfo(`Enter the password reset code sent to ${email}.`);
        return;
      }
      if (flow === 'reset') {
        if (password !== confirmPassword) throw new Error('Passwords do not match.');
        await requestJson('/api/auth/email-otp/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp, password }),
        });
        const signedIn = await requestJson('/api/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, callbackURL: window.location.href }),
        });
        if (signedIn.twoFactorRedirect) {
          setFlow('mfa');
          return;
        }
        await onChange();
        onClose();
        return;
      }
      const signedIn = await requestJson('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, callbackURL: window.location.href }),
      });
      if (signedIn.twoFactorRedirect) {
        setFlow('mfa');
        return;
      }
      await onChange();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function social(provider) {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const result = await requestJson('/api/auth/handoff/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          returnTo: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        }),
      });
      if (result.url) window.location.assign(result.url);
      else throw new Error('The identity provider did not return a sign-in URL.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Social sign-in failed.');
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await requestJson('/api/auth/sign-out', { method: 'POST' });
      await onChange();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-out failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  const emailFlow = flow === 'email';
  return (
    <div
      className="auth-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
        {flow === 'account' ? (
          <>
            <h2 id="auth-title">Your account</h2>
            <p>{user?.email}</p>
            {window.location.pathname === '/admin' && <a href="/">Return to documentation</a>}
            {user?.canAdmin && <a href="/admin">Admin dashboard</a>}
            <Button variant="outline" disabled={busy} onClick={signOut} loading={busy}>
              Sign out
            </Button>
          </>
        ) : (
          <>
            <h2 id="auth-title">
              {flow === 'verify'
                ? 'Verify your email'
                : flow === 'mfa'
                  ? 'Two-factor verification'
                  : flow === 'forgot'
                    ? 'Reset password'
                    : flow === 'reset'
                      ? 'Set password'
                      : mode === 'sign-up' && (emailFlow || flow === 'sign-up')
                        ? 'Create your account'
                        : 'Sign in'}
            </h2>
            {flow === 'verify' && <p>Enter the verification code sent to {email}.</p>}
            {flow === 'mfa' && <p>Enter a code from your authenticator app or use a backup code.</p>}
            <AuthForm onSubmit={submit}>
              <AuthMessage error={error} info={info} />
              {emailFlow && (
                <AuthField
                  id="email"
                  label="Email"
                  type="email"
                  placeholder="socrates@example.com"
                  autoComplete="username"
                  autoFocus
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              )}
              {flow === 'enter' && (
                <>
                  <AuthField id="email" label="Email" autoComplete="username" value={email} disabled />
                  <AuthField
                    id="password"
                    label="Password"
                    type="password"
                    placeholder="Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoFocus
                    required
                    containerClassName="mt-4"
                    rLabel={
                      <AuthLinkButton
                        type="button"
                        onClick={() => {
                          setFlow('forgot');
                          setError('');
                          setInfo('');
                        }}
                      >
                        Forgot password?
                      </AuthLinkButton>
                    }
                  />
                </>
              )}
              {flow === 'sign-up' && (
                <>
                  <AuthField id="email" label="Email" autoComplete="username" value={email} disabled />
                  <div className="auth-name-fields mt-4">
                    <AuthField
                      id="first-name"
                      label="First Name"
                      placeholder="First Name"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      autoFocus
                      required
                    />
                    <AuthField id="last-name" label="Last Name" placeholder="Last Name" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} required />
                  </div>
                  <AuthField
                    id="password"
                    label="Password"
                    type="password"
                    placeholder="Password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                    containerClassName="mt-4"
                  />
                </>
              )}
              {(flow === 'verify' || flow === 'mfa') && (
                <AuthCodeField
                  id={flow === 'verify' ? 'verification-code' : 'mfa-code'}
                  label={flow === 'verify' ? 'Verification code' : mfaMethod === 'backup' ? 'Backup code' : 'Authentication code'}
                  value={otp}
                  onChange={setOtp}
                  autoFocus
                  onComplete={(value) => {
                    if (value.length === 6 && !busy) {
                      const form = document.querySelector('.auth-card form');
                      if (form instanceof HTMLFormElement) form.requestSubmit();
                    }
                  }}
                />
              )}
              {flow === 'forgot' && <AuthField id="email" label="Email" autoComplete="username" value={email} disabled />}
              {flow === 'reset' && (
                <>
                  <AuthField id="email" label="Email" autoComplete="username" value={email} disabled />
                  <AuthCodeField id="reset-code" label="Password reset code" value={otp} onChange={setOtp} autoFocus />
                  <AuthField
                    id="new-password"
                    label="New Password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                    containerClassName="mt-4"
                  />
                  <AuthField
                    id="confirm-password"
                    label="Confirm Password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    minLength={8}
                    containerClassName="mt-4"
                  />
                </>
              )}
              <AuthSubmitButton
                className={AUTH_SUBMIT_CLASS}
                loading={busy}
                disabled={(flow === 'verify' && otp.length < 6) || (flow === 'mfa' && (mfaMethod === 'totp' ? otp.length !== 6 : !otp.trim())) || (flow === 'reset' && otp.length < 6)}
              >
                {emailFlow
                  ? 'Continue'
                  : flow === 'verify'
                    ? 'Verify'
                    : flow === 'mfa'
                      ? 'Verify code'
                      : flow === 'sign-up'
                        ? 'Create Account'
                        : flow === 'forgot'
                          ? 'Send Reset Code'
                          : flow === 'reset'
                            ? 'Reset Password'
                            : 'Sign In'}
              </AuthSubmitButton>
              {emailFlow && <AuthSocialButtons providers={providers} loading={busy} onSelect={(provider) => social(provider)} />}
            </AuthForm>
            {flow === 'mfa' && (
              <AuthLinkButton
                type="button"
                onClick={() => {
                  setMfaMethod(mfaMethod === 'totp' ? 'backup' : 'totp');
                  setOtp('');
                  setError('');
                }}
              >
                {mfaMethod === 'totp' ? 'Use a backup code' : 'Use an authenticator code'}
              </AuthLinkButton>
            )}
            {flow !== 'verify' && flow !== 'mfa' && flow !== 'forgot' && flow !== 'reset' && (
              <AuthLinkButton
                type="button"
                onClick={() => {
                  if (flow !== 'email') {
                    setFlow('email');
                    setInfo('');
                    setError('');
                    setPassword('');
                    return;
                  }
                  setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
                  setInfo('');
                  setError('');
                }}
              >
                {flow === 'email' ? (mode === 'sign-in' ? 'Create an account' : 'Already registered? Sign in') : 'Back'}
              </AuthLinkButton>
            )}
            {(flow === 'forgot' || flow === 'reset') && (
              <AuthLinkButton
                type="button"
                onClick={() => {
                  setFlow('enter');
                  setOtp('');
                  setPassword('');
                  setConfirmPassword('');
                  setError('');
                  setInfo('');
                }}
              >
                Back to sign in
              </AuthLinkButton>
            )}
          </>
        )}
      </section>
    </div>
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
    const result = await requestJson(`/api/docs?path=${encodeURIComponent(window.location.pathname)}`);
    if (result.document) result.document.content = mdToDocsVal(result.document.source ?? '');
    setData(result);
    setError('');
    return result;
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
        <AuthDialog open={dialogOpen} user={data?.user ? { ...data.user, canAdmin: data.canAdmin } : null} providers={socialProviders} onClose={() => setDialogOpen(false)} onChange={load} />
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
      <AuthDialog open={dialogOpen} user={data.user ? { ...data.user, canAdmin: data.canAdmin } : null} providers={socialProviders} onClose={() => setDialogOpen(false)} onChange={load} />
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
