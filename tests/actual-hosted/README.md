# Actual hosted Docs runtime acceptance

Run `pnpm test:actual-hosted` on the guarded cloud computer with Docker available (the default). The Docker launcher resolves the active local Unix-socket endpoint once, pins every run, port and cleanup command to it, and refuses TCP or SSH contexts. Run `node --test tests/actual-hosted/docker-safety.test.mjs` to verify endpoint guards without Docker. This independent suite starts the actual packaged Docs CLI at `http://127.0.0.1:4338/`, with one uniquely named, loopback-only disposable PostgreSQL database. It is separate from the published and local example suites; it never targets an existing or deployed Docs instance. The launcher uses the package's actual schema, authored repository Markdown, Better Auth credentials for synthetic accounts, and real path warrants. It excludes external Auth provider, SMTP, proxy and hosted database credentials from the runtime child environment.

The native Reporting responsive catalog runs every test at all six default viewports. Settled viewport screenshots are archived under `tests/results/.staging/actual-hosted-screenshots/`, native report artifacts under `tests/results/.staging/actual-hosted-reporter/`, and raw Playwright results at `tests/results/.staging/actual-hosted-playwright.json`. The suite checks sign-in, direct MDX and index routes, reader/write permissions, authorised tree/search interaction, and server-backed edits in a fresh signed-in browser session. Additional toolbar workflows exercise callout and table insertion, table row/column controls, attachment mode, rename, cross-branch move and ZIP export; unique authored fixtures are removed after each case. Typed move tests verify full-path reorder writes, persisted order, active-route reconciliation, and tenant-denial behavior. It does not claim support for attachment upload, which the packaged runtime currently does not expose.

## Cloud computers without Docker or a bundled browser

The launcher also supports an explicitly supplied, compatible PostgreSQL 17 binary directory containing `initdb` and `postgres`. It creates its own temporary cluster, binds to a newly allocated loopback TCP port (without a Unix socket), creates a uniquely named test-only database, validates the resulting URL, and shuts down and removes only that cluster. Do not point it at an installed database server or existing data directory. The PostgreSQL binaries and their runtime libraries must be installed and runnable by a non-root user.

A compatible preinstalled Chromium executable may be provided explicitly; otherwise Playwright uses its normal bundled browser. Neither override downloads binaries.

```sh
ACTUAL_HOSTED_LOCAL_POSTGRES_BIN=/absolute/path/to/postgresql/bin \
ACTUAL_HOSTED_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
PW_VIEWPORTS=all pnpm run test:actual-hosted
```

Keep any PostgreSQL or Chromium provisioning separate from this command and use distributions authorised for the test environment. The runner still requires an actual PostgreSQL server and browser, not mocked database or browser APIs.
