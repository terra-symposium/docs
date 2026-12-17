---
title: Storage providers
description: Keep persistence and identity in the host application.
sidebar:
  hidden: true
---

Storage is a separate choice from the application workflow. Local documents live in a project checkout and can be rendered with `DocsWorkspace` with `variant="local"` without an account or server. Remote documents live in a storage service, outside the project's tracked `docs/` tree. A build can stage them before generating pages. For browser editing backed by that service, mount `DocsWorkspace` and implement the `DocsHostAdapter` operations required for drafts, publishing, history, and attachment upload. The standalone editor component is controlled: the host supplies `value` and receives edits in `onChange`.

## Transfer between sources

For PostgreSQL, set `DOCS_DATABASE_URL` in the environment or CI secret store, then run `docs source connect postgres --url-env DOCS_DATABASE_URL --tree handbook`. This creates the `docs_tree_files` table and records only the provider, environment variable name, and tree name in `package.json`. Keep the connection value out of the project files.

Run `docs source push` to copy local `docs/` files and assets to PostgreSQL, or `docs source pull` to replace local files from the database. Run `docs source status` to see changes on each side. Each successful transfer records file hashes in ignored `.docs/source-state.json`; later transfers refuse to overwrite changes on the destination side. Use `--force` for an intentional replacement. `docs source disconnect` removes the project connection while keeping local files and database rows. A static build uses the local `docs/` tree, so run `docs source pull --force` first in a clean CI checkout when PostgreSQL is the source of truth.

The built-in PostgreSQL source stores one file per row under the selected tree name. Push replaces that tree in one database transaction. Pull stages files locally before replacing `docs/`. This source connection handles file transfer; browser editing still needs the host's authenticated document API and `DocsHostAdapter` below.

For a different remote service, `docs transfer to-remote --adapter ./docs-transfer.mjs` and `docs transfer from-remote --adapter ./docs-transfer.mjs` remain available as an extension point. Add `--dry-run` to validate the transfer. These adapter-based commands initialize empty destinations and do not overwrite an existing tree.

The adapter module exports `readAll()` and `writeAll(files)`. `readAll()` returns an object keyed by paths relative to `docs/`, with string or `Uint8Array` values; return `{}` for an empty source. `writeAll(files)` stores the whole tree and must reject a non-empty destination atomically. Implement these methods using the remote service's SDK or API, with authentication from the host's normal credential store. The CLI does not define a service endpoint or carry credentials. Keep `docs-transfer.mjs` in the project and do not put secret values in it.

```ts
type DocsTransferAdapter = { readAll(): Promise<Record<string, string | Uint8Array>>; writeAll(files: Record<string, string | Uint8Array>): Promise<void> };
```

The transfer initializes the destination; it does not change which source the site or workspace reads. Configure that separately, then verify the copied documents before removing tracked local files.

```tsx
const [value, setValue] = useState<DocsValue>(initialValue);

<Docs mode="edit" value={value} onChange={setValue} />;
```

Do not save on every keystroke. Let the host load a draft, save it with a revision check, and publish it explicitly. The host adapter contract is:

```ts
type DocsHostAdapter = {
  capabilities: DocsHostCapabilities;
  invoke(operation: DocsActionOperation, input?: unknown): Promise<DocsActionResult>;
  loadDraft?(path: string): Promise<DocsHostDocument | null>;
  publishDraft?(path: string): Promise<void>;
};
```

The host must authenticate every write and draft or history read. Use a compare-and-swap revision check so parallel editors cannot overwrite one another. Public readers should receive only published content and published attachment URLs. Local repository-backed hosts use the read-only local adapter and expose no browser write controls.
