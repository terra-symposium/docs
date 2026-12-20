# Configurable authentication for Docs

Make Docs deployments authenticate users against the database configured for that project, with a shared sign-in form and selectable auth methods. Julianna should use its own configured database and support email/password sign-in; social sign-in should be an explicit project choice.

## In scope

- Add a consumer configuration surface in the Docs package settings and/or environment variables for auth mode, database connection, and enabled sign-in methods.
- Have Docs open a connection to the consumer project's existing database using project or CI configuration; keep auth users and sessions in that database.
- Provide the shared Terra email/password form and show Google/Microsoft sign-in when the project configures those providers.
- Allow anyone to register; grant Docs owner permissions to the first account created for that Docs deployment, then manage permissions through records in that deployment's configured database.
- Support configurable reader, editor, and owner roles, with warrants for partial Docs access.
- Protect the Docs pages and editor according to configured roles and warrants.
- Document local and deployed setup, including CI environment configuration and migration requirements.

## Open questions

- Should public email/password registration require email verification, and what project-configured delivery service should send verification codes?

## Current findings

- The Docs CLI already reads `package.json` `docs` settings and environment overrides for site options.
- The current Docs renderer is generated as static Astro output; request authentication needs a runtime boundary in the host app or Docs server integration.
- Terra's shared auth package exposes Better Auth setup and reusable form controls. The social buttons are an add-on to an email-first form, which explains the current orphaned “OR” divider.
- Julianna currently stores site content in SQLite. Its auth adapter and the Docs package's database contract must support the consumer's chosen database instead of assuming the Website's PostgreSQL pool.
- Registration is open. The first account created for a deployment receives the Docs owner role, and later role changes are controlled through that deployment's database.
- Email/password is always available; Google and Microsoft are shown only when configured for that Docs deployment.
- Docs opens its database connection from project or CI configuration and must point at the project's existing database, not a separate auth database.
- The first release supports SQLite and Postgres.
- Docs consumers can configure reader, editor, and owner roles. A project setting can turn warrants on for path-level read/write scope; when warrants are off, users with the same role have access to the same resources.
- Warrants target Docs paths and grant read or write access. When enabled, a user without a matching warrant is denied access; the role sets the maximum permission a warrant can grant.

## Success criteria

- A Docs consumer can configure auth for its own database through project settings and deployment environment values.
- Julianna's sign-in flow uses its configured database and offers the agreed account methods in the shared form.
- Unauthenticated requests cannot read protected Docs pages or use the editor; authenticated requests can.
- Setup, migration, and CI configuration are documented, and runtime behavior is verified for the supported database/auth modes.
