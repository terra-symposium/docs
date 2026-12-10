# Docs package test tasks transferred from Website

The task bullets below are preserved verbatim from the Website inventory. Their old line numbers and candidate-test links refer to the historical Website snapshot. Each block names the current Docs source owner; recheck line numbers and candidate paths before executing a task. Host-action and server sections map to the host contract because Docs deliberately does not implement a consumer’s Sanity persistence backend.

## Current verification and DataTable ownership

- Latest full `CI=true pnpm test` passed on 2026-12-07: unit 269/269, local browser 127/127, published browser 14/14. The canonical workbook contains 409 passed identities and 0 failures, timeouts, skips, or interruptions. Timing grades are separate from assertion status: local 84 pass, 38 warning, 5 fail; published 6 pass, 5 warning, 3 fail. The shared reporting package grades test durations at 2,000 ms (warning) and 5,000 ms (fail) by default. These timing grades did not fail the test command.
- `pnpm run check`, `pnpm run docs:sanitize`, `pnpm run docs:tree:check`, and `CI=true pnpm run test:source-coverage` pass. The broad `pnpm run hygiene:all` check still reports repository-wide single-use/TSDoc/naming findings and cannot read GitHub alert APIs (Dependabot, malware, code scanning, secret scanning; 403). Keep this baseline separate from test assertions and the required source coverage result.
- Latest `pnpm run test:source-coverage` validates 638 rows across 56 bounded source files. A fresh extension-based inventory found 122 TypeScript/JavaScript files under `bin/`, `scripts/`, `site/`, and `src/`; 66 are outside the curated map and are not thereby proven untested. The complete inventory and deliberate exclusions are documented in their owner sections below. The broader source inventory remains open.
- `pnpm run test:source-coverage` validates 418 rows across 53 bounded scopes. The current map covers 53 of 102 TypeScript/JavaScript source files under `bin/`, `scripts/`, `site/`, and `src/`; 49 remain unmapped. Astro and Python source are outside this validator's parser. The whole-file mapping for `src/components/docs/_editor.tsx` links its lazy nested editor wrapper and both loader callbacks to the callout browser assertion in `tests/authoring/browser/docs/callout.spec.ts`. The full `src/components/docs/BlockContext.tsx` file is also mapped: browser cases cover nested action aggregation, submenu execution after close, default block-selection event details, and the disabled path. `src/components/docs/BlockGuidance.tsx` links its shared layout and all six `renderKind` branches to browser assertions: Markdown and code tabs, custom Card, Nodes diagram, embed iframe, quiz no-host fallback, and TypeScript-doc scope. The specialized cases share one fixture and browser case because they all change only the fixture's requested renderer and assert distinct visible output. The complete `src/lib/workspace/editor-dom.ts` scope maps selection capture, caret offsets, delayed paste, focused CodeMirror lookup, HTML-to-Markdown conversion, and server fallbacks. Four browser cases exercise DOM helpers; one Node case checks the no-window branch. This does not establish browser clipboard permissions, editing persistence, or workspace rendering. The broader source inventory remains open.
- Prettier checks for the changed Markdown and tests plus scoped `git diff --check` pass.
- `tests/workspace/theme.test.mjs` adds two focused cases for `docsHueTheme`: all 12 primary and complementary secondary steps for an accent hue, and all 12 neutral primary, secondary, and gray steps for `null`. The focused Node run passed 2/2. This is a direct helper contract; it does not verify rendered theme behavior in a browser. Historical count before the Markdown serializer scope was mapped: 108 rows across 26 files (93 behavior links, 15 owner-covered exclusions). Current count is recorded in the verification summary.
- `tests/datatable/browser/datatable.spec.ts` now exercises `AddSheet` through a deterministic route fixture: visible and hidden fields, defaults, nested field updates, submit payload, and dialog close. All 12 declarations/callbacks in `src/components/datatable/components/record/Record.tsx` map to that owner assertion; the user-visible output is checked, but server persistence is outside this component contract. Focused browser case passed 1/1 at XL, and the Standards coverage validator passed 334 rows across 50 files.
- `tests/datatable/unit/datatable.test.mjs` now imports the built column builder directly and asserts its public column contract: explicit IDs and accessor fallback, custom placement, configured order, nested grouping, preview access, and edit callback arguments. All 19 runtime declarations/callbacks in `src/components/datatable/features/columns.tsx` map to this assertion-bearing case. The focused DataTable unit file passed 25/25; layout remains covered separately by the browser suite.
- `tests/datatable/unit/datatable.test.mjs` imports the public `@terra-symposium/docs/datatable` subpath and covers cache/store setup, persisted UI/view sanitization, field accessors and validation, schema snapshots and source mappings, record merge/ID normalization/export, filters, inline sort, nested path/list/mapping helpers, preview-field priority, and JSON download URI/name/click behavior. Export cases assert new-record passthrough, nested merge-key retention on changed records, unchanged-input preservation, and transient-field exclusion. `resPreviewField` chooses a marked nested member first, otherwise the first nested member, then an exact field match, and returns `undefined` for a miss; selection does not mutate schema order. `tests/datatable/browser/datatable.spec.ts` covers a local two-record render, context-menu sorting, dialog-cell data/close callback, `DataTable.onSave` receiving the edited row with its hidden merge key, and `DataTableToggleList` disabling a locked item while forwarding an enabled item and checked state. The download assertion stubs `document.createElement`; it proves the helper contract, not an actual browser download. The source-plan validator scans complete listed files, so these focused DataTable cases are not partial entries in `config/test-coverage.json`.
- Remaining DataTable work: map every exported helper to assertions; exercise other component editors, external persistence/network adapters, and save failure/retry, discard, and auto-save behavior. The dialog-cell test does not assert value persistence. The table save case proves only the local callback payload, not a server write. Public helper tests do not establish complete export or branch coverage.
- The local `config/test-coverage.json` contract is checked by `pnpm run test:source-coverage` against the sibling Standards source. This bounded local validator does not establish package-wide or repository-wide coverage enforcement; keep the broader inventory evidence-based.
- A one-off AST screening pass on 2026-12-04 found 417 exported runtime function-like declarations across 96 TypeScript/JavaScript source files under `src/`, `src/site/src/`, `bin/`, and `scripts/`. At that time, 38 declarations had source markers and 379 did not. This dated screening is not a current count; use the coverage map for current scope. Its unmarked declarations are candidates, not confirmed missing tests, because the scan did not classify framework routes/components, re-exports, callback ownership, `.astro` code, or non-exported helpers. The validator now covers 51 complete-file scopes and remains a subset. Continue auditing remaining source against its public owner and actual assertions.

## Current owner: `src/lib/astro.ts`

- [x] `DOCS_VITE_OPTIMIZE_DEPS`: [`tests/site/astro-config.test.mjs`](site/astro-config.test.mjs) verifies every public JavaScript export is optimized, key styling/React/CommonJS transitive dependencies are explicit, and no optimizer entry is duplicated.
- [x] `resolvablePrebundle`: the same suite checks a valid `file:` package URL and rejects a `node:` resolution with the dependency named in the error.

## Current owner: `src/site/src/lib/routes.ts`

- [`tests/site/routes.test.mjs`](./site/routes.test.mjs) covers base-aware page URLs and 404 leaf selection. The agent fallback case supplies two agent leaves and asserts the first is retained; navigation leaf precedence, catalog fallback, hidden/404 exclusions, and empty-catalog root fallback are separate assertions in the same focused suite.
- Evidence limit: these are direct helper tests. The published 404 browser case verifies a rendered link and load; it does not exercise non-root deployment bases or agent-only navigation.

## Current owner: `src/site/base-path-remark-plugin.mjs`

- [`tests/site/routes.test.mjs`](./site/routes.test.mjs) applies the exported transformer to a nested Markdown/MDX tree and checks root and already-prefixed routes, authored resource links, HTML `href`/`src` attributes with query and fragment suffixes, and unchanged protocol-relative, external, fragment-only, relative, and non-string URL values.
- The coverage map links the URL helpers, HTML replacement callback, exported plugin, returned transformer, and recursive visitor to this public boundary test. These mappings prove URL rewriting behavior; they do not test Astro's deployed server or browser navigation, which are owned by the site build and browser suites.

## Current owner: `src/lib/docs/local-markdown.ts`

- Covered by [`tests/site/markdown.test.mjs`](./site/markdown.test.mjs): `splitMdSrc` for frontmatter/body separation; `editedMdSrc` for preserved metadata, title/description changes, and invalid-frontmatter rejection; `mdDownloadName` for extension-preserving names; `siteImageUrls` for relative Markdown, HTML, and final-table-cell images, deployment-base prefixes, and untouched remote/fenced references; `downloadMdFile` for Markdown Blob type/content, anchor URL/filename/click/removal, and deferred URL revocation.
- Remaining module gap: none of the five exported functions lacks a direct assertion. This focused DOM-stub test proves the helper's anchor and URL lifecycle contract; it does not claim end-to-end browser download behavior or complete branch coverage.
- Lesson: test image rewriting in each syntax context because the helper intentionally treats standalone Markdown images, the final table cell, HTML `img` tags, fenced code, and external URLs differently. Test frontmatter failure only when an edit requires YAML parsing; unchanged metadata bypasses reserialization. For browser APIs that expose a small deterministic contract, stub the globals and assert the Blob and DOM calls, then state clearly whether navigation/download behavior was exercised in a real browser.

## Current owner: `src/lib/workspace/navigation.ts`

- Covered by [`tests/workspace/navigation.test.mjs`](./workspace/navigation.test.mjs): the module's sole runtime function, `navigateDocs`, is asserted for query merging and target-value precedence, setting/removing `mode`, matching history and `docs:navigate` URLs including hashes, transition activation, delayed transition cleanup, and leaving transition state idle when URL parsing fails. [`tests/workspace/browser/navigation.spec.ts`](./workspace/browser/navigation.spec.ts) owns page-level navigation and hot-swap behavior.
- Audit finding: malformed target URLs throw during parsing. Transition state now becomes local only after URL parsing and `pushState` succeed, preventing a failed parse or history update from leaving the shell marked as navigating. The new unit case links this failure contract to `docs.workspace.navigation.navigate`; this adds one test case but no source row.
- Audit finding: history received `url.hash`, but the dispatched `docs:navigate` event omitted it. The unit case exposed this mismatch; the event detail now includes the hash so listeners receive the same route that history displays.
- Coverage map increment: added `navigateDocs` and its query-reconciliation callback to `config/test-coverage.json`, linked to the existing IDs `docs.workspace.navigation.query-mode` and `docs.workspace.navigation.view-mode`. Historical note: the plan had 65 mapped rows across 16 source files at that point in the migration; the current plan count is recorded in the verification summary above. The later malformed-URL regression added one test case linked to this existing source row.
- Scope boundary: this entry covers `navigation.ts` only. `src/lib/workspace/tree.ts` path and tree helpers remain separate; do not infer their coverage from this navigation test.
- Lesson: assert the URL at every handoff in a navigation chain. A correct `pushState` alone can conceal stale consumers if the accompanying custom event drops query or fragment data.

## Current owner: `src/components/workspace/navigation.tsx`

- Covered by [`tests/workspace/navigation.test.mjs`](./workspace/navigation.test.mjs): the rendered Docs navigation is checked for its accessible landmark, nested linked and label-only groups, active ancestor, exact current page, and query/fragment-insensitive path matching. The test links `pathKey`, `isActivePath`, and `DocsNavigation` separately in `config/test-coverage.json`.
- Scope boundary: the server-rendered tree proves markup and route-state selection; browser behavior, keyboard navigation, and styling geometry remain outside this case.

## Current owner: `src/lib/workspace/tree.ts`

- Covered by [`tests/workspace/tree.test.mjs`](./workspace/tree.test.mjs): all seven runtime declarations have direct assertions for route parsing, filename sanitization, index detection, branch/leaf identity, deep-path retention, unique depth-first IDs, and sibling selection/misses.
- Test observations: `parseDocsRoute` strips query/hash before segment parsing and treats `index.html` as the containing route; empty input resolves to the configured `/docs` root. `keepDeepPath` compares complete suffix segments. `getSiblings` returns the input roots for `''`/`.` and an empty list for missing branches or leaf targets.
- Compatibility note: `sanitizeName` currently replaces each unsupported character separately and preserves existing hyphens, so punctuation can yield repeated hyphens. The test records this actual behavior; do not silently change generated route/file names as part of a test-only cleanup.
- `getStableKey` also has a deterministic assertion for its runtime-only fallback by stubbing and restoring `Math.random`; the fallback input remains outside the declared `Tree` union. Browser coverage for sidebar navigation remains in `tests/workspace/browser/`.
- Lesson: probe normalization helpers with punctuation, Unicode, query/hash, root, and suffix-boundary inputs. Compare the implementation with its TSDoc before deciding whether a surprising result is a compatibility contract or a product bug; a test should not disguise the mismatch.
- The tree module is included in the opt-in local `config/test-coverage.json` contract. The inline `getSiblings` predicate is classified as owner-covered by the branch-match/missing-segment case, not as an independently meaningful behavior.

## Current owner: `src/lib/workspace/state.ts`

- The existing browser case covers malformed JSON and values rejected by the mode/sidebar validators. Added a separate `localStorage.getItem()` security-error case linked to `docs.workspace.state.read-storage-unavailable`; both persisted atoms must fall back to `view` and `true` when browser storage cannot be read.
- Lesson: simulate storage denial before the page's module scripts run. Replacing `Storage.prototype.getItem` in `addInitScript` exercises the guarded initialization path without conflating it with later write behavior.
- Scope boundary: this case checks read-failure initialization in Chromium; it does not exercise write denial or storage policy across browser engines.

## Current owner: `src/lib/workspace/assets.ts`

- `uploadAssetChunked` is linked in [`config/test-coverage.json`](../config/test-coverage.json) to six direct test IDs in [`tests/workspace/assets.test.mjs`](./workspace/assets.test.mjs): single empty chunk, multi-chunk order/options/progress, action rejection/stop, and missing final response.
- The chunk width is `0.9 * 1024 * 1024` (943,718.4 bytes). `Blob.slice` truncates fractional boundaries; a file of `ceil(width)+3` bytes yields 943,718 and 4 byte chunks. The progress callback receives actual chunk byte lengths, not a nominal fixed size.
- Action payloads use `write.asset.upload`, repeat destination/options per chunk, and identify the final response only from the last action result. An error stops later chunks and is logged/rethrown; a missing final result fails after the loop without the per-chunk error log.
- Scope boundary: these tests stub `actionProxy.invoke`; they do not verify host-side chunk assembly, concurrent uploads, browser picker behavior, or a real upload transport. `workspace.ts` contains a duplicate legacy uploader and is not covered by this module plan.
- Lesson: test the multipart request at the host-action boundary, inspect actual `Blob.slice` lengths at fractional boundaries, and distinguish per-chunk failures from a missing final response raised after the loop.
- The source-coverage map links all five exports and accounts for the three nested callbacks: line iteration and reference rewriting are exercised by Markdown, HTML, table, remote, and fenced examples; scheduled URL revocation is asserted by capturing and invoking the timer callback. The current 638-row, 56-file source contract runs automatically at the start of `pnpm run test:unit`; `pnpm run test:source-coverage` runs it on its own against the sibling local Standards API.

## Current owner: `src/lib/docs/layout-classes.ts`

- [`tests/workspace/layout-classes.test.mjs`](./workspace/layout-classes.test.mjs) asserts the complete shared class map used by editor, quiz, toolbar, and sidebar controls. This catches accidental token drift at the production owner.
- Scope boundary: the test is a static class-token contract. The component browser suites own rendered layout, responsive behavior, and accessibility.

## Current owner: `src/lib/runtime/runtime.ts`

- [`tests/workspace/runtime.test.mjs`](./workspace/runtime.test.mjs) covers every runtime declaration and nested graph callback: class merging and primitive guards, tagged diagnostics, error extraction, scoped traces, browser notification dispatch, ID normalization, graph reference preservation, dark-mode detection, visible/dangling graph-edge filtering with terminal completion, and host-branded document titles. All 22 source markers link to assertion-bearing cases in `config/test-coverage.json`.
- Scope boundary: browser globals and the host adapter are stubbed. These tests prove the shared module contract, not browser rendering, real host notifications, or network behavior.

## Current owner: `src/lib/workspace/editor-dom.ts`

- [`tests/workspace/browser/editor-dom.spec.ts`](./workspace/browser/editor-dom.spec.ts) calls the production helpers through a test-only Astro page, covering collapsed/expanded selection, nested/detached DOM paths, text and element offsets, offset clamping, two-frame insertion, focused CodeMirror discovery, and HTML conversion for headings, inline formatting, links, lists, code, tables, images, and leaf separators. [`tests/workspace/editor-dom.test.mjs`](./workspace/editor-dom.test.mjs) verifies server behavior when browser globals are absent: raw HTML fallback, synchronous paste, no selection range, and the warning diagnostic.
- `config/test-coverage.json` maps all 13 declarations and nested callbacks to these assertions. The browser fixture is infrastructure for the test only; it is not a product route.
- Scope boundary: this proves DOM helper contracts in Chromium and SSR fallback contracts in Node, not real clipboard permissions, editor persistence, or workspace rendering.

## Current owner: `src/lib/runtime/content/markdown.ts`

- [`tests/authoring/content-markdown.test.mjs`](./authoring/content-markdown.test.mjs) directly tests code serialization, Markdown fallback conversion, pipe-table parsing, and raw table cleanup. It covers empty/malformed input, escaped delimiters, custom cell renderers, nested template-string unwrapping, cyclic JSON fallback, language attributes, HTML escaping, multiline text, indentation, and style removal. All 27 declarations/callbacks are mapped in `config/test-coverage.json`; private callbacks are tied to their exported transformation assertions.
- The query-link case exposed a bug: `renderMd` escaped prose, then escaped a matched URL a second time. It now reuses the escaped URL and the test checks a single HTML entity for a query ampersand.
- Scope boundary: these are direct Node serializer tests. They do not prove browser DOM rendering, Markdown model round-trips, React rendering, or live clipboard behavior.

## Current owner: `src/lib/workspace/host-runtime.ts`

- [`tests/workspace/workspace.test.mjs`](./workspace/workspace.test.mjs) verifies `getDocsHostAdapter()` returns `undefined` before configuration and the installed adapter afterward, enabled reads/writes, denials for disabled write/attachment/reorder/history capabilities, pass-through when attachment/reorder/history are enabled, and custom-block registry replacement/clearing while preserving shared array identity. Both public declarations are mapped in `config/test-coverage.json`.
- Lesson: authorization tests need both sides of each capability branch. A denial-only fixture can miss an adapter that also rejects authorized operations; assert the exact forwarded operation and input when capabilities are enabled.
- Scope boundary: this proves dispatch and capability policy at the host boundary, not persistence, network behavior, or a consumer database.

## Current owner: `src/lib/workspace/toolbar.ts`

- [`tests/workspace/toolbar.test.mjs`](./workspace/toolbar.test.mjs) checks heading and table precedence, known Docs block aliases, allowed custom kinds, math/editor roots, and unsupported selections. All three cases are linked to the file's single declaration in `config/test-coverage.json`.
- Lesson: a pure DOM reader can use small doubles for `closest`, `matches`, and attributes; reserve browser tests for behavior that depends on a live selection or layout.
- Scope boundary: this verifies mapping from a supplied element to a toolbar kind, not how a browser editor updates its selection.

## Current owner: `src/lib/docs/block-types.ts`

- [`tests/authoring/block-types.test.mjs`](./authoring/block-types.test.mjs) checks H4-H6 Markdown and HTML detection with exact source lines, while ignoring inline code, HTML comments, and fenced Markdown/HTML. The registry case asserts default registration order, permanent exclusion of Markdown-only tabs/accordions, selective host disabling, and that the exported registry stays unchanged.
- All two exported functions and their three callbacks are accounted for in `config/test-coverage.json`. The comment callback preserves line offsets; the line callback identifies issue positions through compatible fence open/close lengths; the registry callback filters by host capability without reordering the canonical list.
- Lesson: test source-to-output positions as well as inclusion/exclusion cases. A heading validator must not report examples hidden in comments, inline code, or fenced code, and must keep later line numbers stable after stripping comment text.
- Scope boundary: these cases verify the pure validation/registry helpers, not an editor DOM or persisted Sanity schema.

## Current owner: `src/lib/runtime/shared.ts`

- [`tests/workspace/runtime-shared.test.mjs`](./workspace/runtime-shared.test.mjs) covers all 12 runtime declarations: root/path normalization, Docs path membership, nested leaf extraction, endpoint detection, display labels, dirname/basename/title helpers, route construction, and route parsing. The two inline callbacks are separately linked to tests that assert their returned paths and parsed segments.
- Host-routing coverage installs a minimal adapter and asserts its route path, route builder, and route resolver are used. URL tests include a root index page, a draft leaf, and malformed absolute URL fallback.
- Lesson: retain the exact path contract at boundary shapes. An `index.html` final segment resolves its containing branch; a two-segment route is a branch, while a three-segment route contains a leaf. The function-level source plan does not cover other runtime modules.

## Current owner: `src/site/src/components/mdx.tsx`

- [x] All five runtime declarations are mapped to assertion-bearing published browser cases in `tests/site/browser/static-code-blocks.spec.ts`: clipboard success and exact copied text, clipboard failure feedback and reset, plus MutationObserver enhancement for inserted nodes. `pnpm run test:source-coverage` validates the complete file scope.
- Lesson: the published route loaded the enhancer but did not contain its legacy `.copy pre.astro-code` selector shape. Inject a minimal code block after navigation to exercise the real MutationObserver and clipboard boundary; do not mistake an unrelated rich editor code block for this static renderer.

## Current owner: `src/lib/runtime/action-proxy.ts`

- The four runtime declarations in scope are linked in [`config/test-coverage.json`](../config/test-coverage.json) to direct assertion tests in [`tests/workspace/action-proxy.test.mjs`](./workspace/action-proxy.test.mjs): default unconfigured invocation, root invocation, nested property lookup, and nested callable dispatch.
- `actionProxy.invoke` returns `{ error: Error }` when no host is configured and includes the requested operation in its message. Root `actions(payload, extra)` dispatches the empty operation path and forwards only `payload`.
- Nested lookup appends property segments with dots (`actions.read.doc.list` becomes `read.doc.list`) and returns `undefined` for symbol keys on both root and nested proxies. The nested call forwards its first input and returns the host result unchanged.
- Scope boundary: proxy dispatch tests replace and restore `actionProxy.invoke`; they do not prove capability enforcement, authorization, persistence, or real transport. `tests/workspace/workspace.test.mjs` separately verifies host capability denials through `configureDocsHost`.
- Lesson: test the actual public proxy call path, not only direct calls to the backing invoker. For mutable adapters, restore the original function in `finally`; assert both the returned host result and the exact operation/input pair.
- The local source plan checks these four declarations, but Docs still lacks published/CI function-coverage enforcement. Do not interpret the 84-row partial plan as a complete Docs inventory.

## Current owner: `src/lib/runtime/action-proxy.ts`

- [x] The imported Website task block for `astro/src/actions/docs/read.ts` is retired: that source path is absent from the current Website checkout, and the Docs package deliberately delegates reads to its host adapter. The live proxy dispatch and read-capability contracts are covered in `tests/workspace/action-proxy.test.mjs` and `tests/workspace/workspace.test.mjs`; those tests do not claim Website server-action coverage.

## Current owner: `src/lib/runtime/action-proxy.ts`

- [x] The imported Website task block for `astro/src/actions/docs/write.ts` is retired: that module and its listed helpers are absent from the current Website and Docs sources. Docs delegates writes to the host adapter; its allowed and denied write capabilities are asserted in `tests/workspace/workspace.test.mjs`. This does not claim coverage for a Website server action that no longer exists.

## Current owner: `src/components/docs/Docs.tsx`

- [x] `loadContentEditor` and `Docs`: [`tests/authoring/browser/docs/public-docs.spec.ts`](authoring/browser/docs/public-docs.spec.ts) exercises lazy read-only rendering and checks the wrapper class, `aria-readonly`, and supplied content. The edit case checks the named editable textbox and controlled value propagation through `handleChange`.
- Lesson: the responsive Playwright configuration uses declared viewport tags to select tests. An untagged new case can be omitted from all viewport projects without a failing result; add `@viewport:xl` (and its reason annotation) and confirm discovery with `playwright --list` before trusting green totals.

## Current owner: `src/components/workspace/`

### Migrated task text from Website `astro/src/components/TerraDocsClient.tsx`

- [ ] `customBlockRenderers` (line 40): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@41` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `actionAt` (line 59): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `TerraDocsClient` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `invoke` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `assetUrl` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resolveRoute` (line 99): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `isDevelopmentOrigin` (line 103): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/terra/editor/ContentEditor.tsx`

### Migrated task text from Website `astro/src/components/editor/Editor.tsx`

- [ ] `invoke` (line 58): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@74` (line 74): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@75` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@76` (line 76): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@77` (line 77): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 84): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@87` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@90` (line 90): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@91` (line 91): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@92` (line 92): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@95` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@98` (line 98): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@99` (line 99): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@100` (line 100): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@101` (line 101): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@102` (line 102): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@103` (line 103): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@104` (line 104): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@105` (line 105): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@106` (line 106): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@107` (line 107): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@108` (line 108): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@109` (line 109): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@110` (line 110): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@111` (line 111): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@112` (line 112): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@113` (line 113): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@114` (line 114): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@115` (line 115): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 122): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `toEditorSchemaType` (line 164): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@167` (line 167): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `renderTextStyle` (line 189): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `TerraTextBlock` (line 207): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@208` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `docsRendererPair` (line 237): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `render` (line 245): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `docsEditorPair` (line 263): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 271): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `docsSectionsPair` (line 282): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 287): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `renderTableEditorBlock` (line 303): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `renderCalloutEditorBlock` (line 313): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `articleTodoPair` (line 324): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 329): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `articleRendererPair` (line 347): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `render` (line 355): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `DefPreview` (line 372): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ArticleQuestionPreview` (line 387): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `problemEditorType` (line 400): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `problemMemType` (line 411): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@412` (line 412): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `problemRendererPair` (line 423): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `render` (line 431): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `ProblemMapPreview` (line 448): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ProblemRuntimePreview` (line 460): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ProblemStructurePreview` (line 479): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `renderBody` (line 481): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `toEditorVal` (line 496): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@497` (line 497): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@507` (line 507): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@521` (line 521): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@532` (line 532): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@538` (line 538): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `toEditorNestedContent` (line 564): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `isTerraContentMem` (line 575): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `srcMem` (line 587): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `toTerraContent` (line 599): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@600` (line 600): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@606` (line 606): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@624` (line 624): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@635` (line 635): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@641` (line 641): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ContentChangeListener` (line 662): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@663` (line 663): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@665` (line 665): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Editor` (line 699): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `updateContent` (line 716): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `validContentNesting` (line 717): Test valid, malformed, empty, and boundary input; assert exact output or error. No direct test file is linked yet.
- [ ] `callback@739` (line 739): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@754` (line 754): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@754` (line 754): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@757` (line 757): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@757` (line 757): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@761` (line 761): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 770): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@771` (line 771): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@771` (line 771): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 774): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `render` (line 783): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@795` (line 795): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@813` (line 813): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@821` (line 821): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@822` (line 822): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@823` (line 823): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@830` (line 830): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/terra/editor/docs/BlockContext.tsx`

### Migrated task text from Website `astro/src/components/editor/_block_context.tsx`

- [ ] `BlockContext` (line 34): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@40` (line 40): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@45` (line 45): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 63): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@75` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@82` (line 82): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@91` (line 91): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@95` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@109` (line 109): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/docs/blocks.tsx and src/components/docs/view.tsx`

### Migrated task text from Website `astro/src/components/editor/_blocks.tsx`

- [ ] `TabsGroup` (line 54): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@74` (line 74): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onDelete` (line 80): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `onRename` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@96` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `TabsItem` (line 114): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `AccordionGroup` (line 122): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `AccordionItem` (line 145): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@157` (line 157): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `EditorTabsList` (line 198): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@221` (line 221): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@228` (line 228): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@231` (line 231): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@245` (line 245): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/docs/_attachments.tsx and src/components/docs/blocks.tsx`

### Migrated task text from Website `astro/src/components/editor/_docs_attachment_picker.tsx`

- [ ] `DocsAttachmentPicker` (line 42): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@55` (line 55): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@60` (line 60): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@75` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@83` (line 83): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@86` (line 86): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@93` (line 93): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/docs/_toolbar.tsx and src/components/docs/blocks.tsx`

### Migrated task text from Website `astro/src/components/editor/_terra_toolbar.tsx`

- [ ] `TerraToolbar` (line 150): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `sync` (line 170): Run on clean input; verify deterministic output and a useful failure on invalid input. No direct test file is linked yet.
- [ ] `cmd` (line 177): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@193` (line 193): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@210` (line 210): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@225` (line 225): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@226` (line 226): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@226` (line 226): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@232` (line 232): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@233` (line 233): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@245` (line 245): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@257` (line 257): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `cell` (line 272): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@307` (line 307): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@308` (line 308): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@308` (line 308): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@327` (line 327): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@329` (line 329): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@334` (line 334): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `InsertMenu` (line 366): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@378` (line 378): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@379` (line 379): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `choose` (line 380): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@399` (line 399): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@401` (line 401): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@402` (line 402): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@408` (line 408): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@418` (line 418): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@420` (line 420): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@421` (line 421): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@427` (line 427): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ToolbarButton` (line 452): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.

## Current owner: `src/components/terra/editor/ContentEditor.tsx`

### Migrated task text from Website `astro/src/components/editor/_todo_block.tsx`

- [ ] `TodoBlock` (line 29): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/terra/editor/ContentEditor.tsx`

### Migrated task text from Website `astro/src/components/editor/_todo_inline.tsx`

- [ ] `TodoInline` (line 29): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/lib/types.ts and src/lib/runtime/content.ts`

### Migrated task text from Website `astro/src/components/editor/problem/_context.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/components/workspace-demo-fixture.ts`

### Migrated task text from Website `astro/src/components/editor/terra-content.mock.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/styles/prose.css`

### Migrated task text from Website `astro/src/components/editor/terra-content.styles.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/components/terra/editor/types.ts and src/lib/types.ts`

### Migrated task text from Website `astro/src/components/editor/types.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/lib/workspace/tree.ts`

### Migrated task text from Website `astro/src/lib/docs-path.ts`

- The migrated `resolveInside` helper is absent from the current Docs source. The current path owner is `parseDocsRoute`; it and the other navigation-tree exports are mapped in `config/test-coverage.json` and asserted in [`tests/workspace/tree.test.mjs`](./workspace/tree.test.mjs).
- Added a direct empty-branch case for `getSiblings`: a matching branch without a `children` array returns `[]`. This complements the existing leaf, missing segment, and populated-branch assertions; it does not imply coverage of the removed path-containment helper.

## Current owner: `src/lib/types.ts`

### Migrated task text from Website `astro/src/lib/workspace/access.ts`

- [ ] `stripPrefix` (line 32): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normWarrant` (line 39): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normDoc` (line 51): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@55` (line 55): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `scopeOf` (line 65): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normTgt` (line 78): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `parseWarrant` (line 85): Test valid, malformed, empty, and boundary input; assert exact output or error. No direct test file is linked yet.
- [ ] `parseLegacyWarrant` (line 100): Test valid, malformed, empty, and boundary input; assert exact output or error. No direct test file is linked yet.
- [ ] `createWarrant` (line 112): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `parseShare` (line 119): Test valid, malformed, empty, and boundary input; assert exact output or error. No direct test file is linked yet.
- [ ] `addAccess` (line 144): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resWarrantAccess` (line 155): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resShare` (line 175): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasTgtAccess` (line 196): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasPerm` (line 212): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasShareAccess` (line 225): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasPathPerm` (line 237): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@246` (line 246): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resPathPerm` (line 255): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resAccess` (line 265): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@270` (line 270): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@271` (line 271): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@272` (line 272): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@275` (line 275): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@276` (line 276): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@277` (line 277): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/lib/workspace/custom-components.ts`

### Migrated task text from Website `astro/src/lib/workspace/component-markup.ts`

- [ ] `componentExport` (line 28): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `toPascal` (line 36): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@41` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/lib/workspace/custom-components.ts and src/components/docs/blocks.tsx`

### Migrated task text from Website `astro/src/lib/workspace/component-registry.ts`

- [ ] `componentClipboardVal` (line 36): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@47` (line 47): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@48` (line 48): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@54` (line 54): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@57` (line 57): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/lib/workspace/markdown-model.ts, src/lib/workspace/markdown.ts, and src/lib/runtime/content.ts`

### Migrated task text from Website `astro/src/lib/workspace/content.ts`

- [ ] `isRec` (line 36): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `ptText` (line 58): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `ptMarkDefs` (line 66): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@68` (line 68): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `renderMarks` (line 80): Render each state; check interactions, accessibility, loading, and error behavior. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@85` (line 85): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `listKind` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `quote` (line 105): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `escHtml` (line 114): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `bodyText` (line 129): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `normBlockMarkers` (line 163): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `toBlockJsx` (line 179): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@183` (line 183): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@188` (line 188): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@212` (line 212): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@248` (line 248): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `fromBlockJsx` (line 271): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@275` (line 275): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@283` (line 283): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@286` (line 286): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@295` (line 295): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@297` (line 297): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@315` (line 315): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@319` (line 319): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@324` (line 324): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@332` (line 332): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `codeAttrs` (line 361): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `stringifyCodeValue` (line 373): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@383` (line 383): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `codeJsx` (line 405): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `codeSrcJsx` (line 419): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `toCodeJsx` (line 431): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@461` (line 461): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@465` (line 465): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@478` (line 478): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@481` (line 481): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `trimPipe` (line 496): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `mdTableToHtml` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@519` (line 519): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@520` (line 520): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@545` (line 545): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@545` (line 545): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@548` (line 548): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@548` (line 548): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@549` (line 549): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `renderMd` (line 563): Render each state; check interactions, accessibility, loading, and error behavior. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@571` (line 571): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@575` (line 575): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@577` (line 577): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@579` (line 579): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@582` (line 582): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `stripNestedAnchors` (line 593): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `sanitizeTableHtml` (line 602): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `fmtRawTable` (line 611): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@622` (line 622): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@624` (line 624): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `atomicTableHtml` (line 642): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `protectMarkupBlocks` (line 658): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `normDocsSpacing` (line 681): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@689` (line 689): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@703` (line 703): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@720` (line 720): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@731` (line 731): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@737` (line 737): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@740` (line 740): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `tableHtml` (line 751): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `renderRow` (line 760): Render each state; check interactions, accessibility, loading, and error behavior. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@762` (line 762): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@791` (line 791): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@793` (line 793): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@807` (line 807): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `nestedMd` (line 818): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `sBlockMd` (line 832): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `blockMd` (line 850): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@853` (line 853): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@871` (line 871): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@887` (line 887): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@888` (line 888): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `escDocsTableTemplates` (line 928): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@929` (line 929): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `editorNestedMd` (line 939): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@942` (line 942): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@944` (line 944): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@950` (line 950): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `problemBlockMd` (line 963): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `editorBlockMd` (line 981): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@984` (line 984): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1003` (line 1003): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `stringifyDocBody` (line 1047): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1050` (line 1050): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `stringifyEditorContentBody` (line 1082): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1085` (line 1085): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `stringifyProblemEditorContentBody` (line 1114): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `currDocMd` (line 1140): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).

## Current owner: `src/components/datatable/features/filter.tsx`

The old Website task list described a filter parser that no longer lives in this component. The current file is the interactive query builder; parser and evaluator helpers are owned by `src/components/datatable/core/shared.ts` and the DataTable utility suite.

- [x] The component's 35 runtime declarations and callbacks are linked to assertion-bearing browser cases in `config/test-coverage.json`. The public DataTable case proves selecting a text operator/value changes visible rows. A private-component harness proves quoted-value insertion, field suggestions, comparator and sort suggestions, token replacement, duplicate-field suppression, blur closing, and external query-store reset.
- [x] Keyboard selection is tested in [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts): ArrowDown changes the active option, `aria-activedescendant` points to the selected option, and Enter commits the query.
- Remaining accessibility gap: no assistive-technology run verifies how the active-option announcement is spoken. The case checks the browser accessibility semantics only.
- Lesson: keyboard behavior needs an assertion on both the committed value and the active-option relationship; Enter alone can pass even when the list never exposed an active option. Comparison suggestions intentionally commit a trailing colon so the user can enter the value next.

## Current owner: `src/components/datatable/features/save.tsx`

### Migrated task text from Website `astro/src/lib/workspace/data-table/persistence.ts`

- [ ] `sects` (line 32): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `writeSects` (line 48): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.

## Current owner: `src/components/datatable/core/utils.tsx`

### Migrated task text from Website `astro/src/lib/workspace/data-table/records.ts`

- [ ] `deepClone` (line 27): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `isPatchBundle`: [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts patch-bundle recognition, malformed `updates`, an empty object, and `null` through the public DataTable export.
- [x] `extractRows`: the same test checks array passthrough, bundle row extraction, absent buckets, and malformed bucket fallback through the public DataTable export.
- [x] `resCacheBucket` and `assignCacheRows`: the same test checks array and bundle results, metadata preservation, and array fallback for an absent bucket. Their helpers were moved into `src/components/datatable/core/cache.ts` so the complete source file can be mapped and validated.
- [ ] `mapSourceRecord` (line 67): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `get` (line 84): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `setDeep` (line 108): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `omitRecKey` (line 135): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `replaceMappingVal` (line 149): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies replacing/removing a matched mapping and that an unmatched source key returns the original mapping object unchanged through the public DataTable export.
- [ ] `callback@150` (line 150): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `coerceRecs` (line 162): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies legacy `{d}` row envelopes, skips invalid rows, and prefers `updates` when both wrapper properties are present through the public DataTable export.
- [ ] `callback@172` (line 172): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `assignNestedVal` (line 184): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies that empty path segments are ignored and scalar/array intermediate values are replaced with objects before assigning the leaf through the public package export.
- [x] `extract` (line 203): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies nested leaf paths, a caller prefix, empty-array omission, and scalar-root omission through the public package export.
- [ ] `callback@206` (line 206): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/editor/schema.tsx`

### Migrated task text from Website `astro/src/lib/workspace/data-table/schema.ts`

- [x] `getAccessorKey` (line 29): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts dotted-key access, empty-string behavior, computed-column `null`, and nonstring-key rejection through the public export.
- [x] `getAccessor` (line 37): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts computed callback invocation, missing callback `null`, and nonfunction callback rejection.
- [x] `normDraft` (line 46): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies an absent draft returns the identical base-row reference; existing assertions cover field merging and fallback to the base `_id` when a draft ID is blank.
- [x] `createId` (line 52): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies passthrough of the native UUID branch and the `grp_` fallback when `crypto.randomUUID` is unavailable, with deterministic random input and restored globals.
- [x] `fieldLabel` (line 60): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies trimmed `__label` aliases take priority, whitespace-only aliases fall back to the last path segment, simple names pass through, and empty names remain empty through the public DataTable export.
- [x] `sortText` (line 69): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts numeric-aware ordering (`field2` before `field10`), case-insensitive equality, and empty-string equality through the public DataTable subpath.
- [x] `sortFieldsByName` (line 77): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts numeric-aware field ordering and that the helper returns a sorted copy without mutating the schema array.
- [ ] `callback@77` (line 77): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `getSortVal` (line 87): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `isNamed` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `coerceUi` (line 108): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies legacy `cols` fallback, type filtering, finite zero sizing, false visibility, and input preservation through the public DataTable export.
- [ ] `callback@114` (line 114): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@115` (line 115): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@116` (line 116): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `coerceViewCfg` (line 128): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) verifies `{groups}` envelopes, skips malformed entries, de-duplicates fields, and retains original positions in fallback IDs through the public DataTable export.
- [ ] `callback@132` (line 132): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@139` (line 139): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `resPreviewField` (line 154): [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts marked nested-field priority, first nested fallback, exact-name fallback, missing-field `undefined`, and unchanged schema order through the public DataTable export.
- [ ] `callback@156` (line 156): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@157` (line 157): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@157` (line 157): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/core/controller.tsx`

### Migrated task text from Website `astro/src/lib/workspace/data-table/state.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/components/datatable/core/utils.tsx`

### Migrated task text from Website `astro/src/lib/workspace/data-table/values.ts`

- [x] `toBoolean`: [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) covers trimmed affirmative and negative string forms.
- [x] `toTrimmedString`: [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) covers number conversion, optional whitespace preservation, and unsupported object input.
- [ ] `resolve` (line 46): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `toStr`: [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) covers undefined and deterministic object serialization.
- [ ] `formatVal` (line 74): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [x] `toDate`: [`tests/datatable/unit/datatable.test.mjs`](./datatable/unit/datatable.test.mjs) asserts epoch number and bigint conversion plus invalid text, empty values, unsupported boolean/object inputs, and invalid `Date` rejection.

## Current owner: `src/lib/workspace/local-markdown.ts`

### Migrated task text from Website `astro/src/lib/workspace/download.ts`

- [ ] `download` (line 8): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.

## Current owner: `src/lib/workspace/attachments.ts`

### Migrated task text from Website `astro/src/lib/workspace/file-types.ts`

- Covered by [`tests/workspace/attachments.test.mjs`](workspace/attachments.test.mjs): asserts the exact category list, default filter value, independent initial state, and that atom updates do not mutate the exported category list.
- Scope limit: the module defines a shared category list and nanostores filter only. Upload, persistence, and rendered filtering are covered at their respective workspace/UI boundaries.

## Current owner: `src/lib/runtime/leaf.ts`

- Covered by [`tests/workspace/leaf.test.mjs`](workspace/leaf.test.mjs): `toPortableBody` preserves an array reference and normalizes non-arrays to `[]`; `currLeafSrc` preserves Markdown strings verbatim, selects `main` arrays before `content`, falls back to `content` when `main` is not an array, serializes blocks, and returns an empty string for unsupported shapes.
- Scope limit: the current module has only these two exports. It does not read a host `source` field or implement version-history helpers listed in the migrated Website inventory; those old names are not current Docs behavior. The test exercises deterministic serialization through the built package output, not browser editor integration.
- Lesson: recheck migrated inventory names against the current source before opening coverage tasks. Host data fields that the Docs package does not consume should be recorded as limits, not turned into speculative tests.

## Current owner: `src/lib/runtime/nodes.ts`

- [x] Current source inventory: `parseNodesMarkup` is the public adapter over the existing inline parser; both exported payload helpers and every nested executable declaration in this module are mapped in `config/test-coverage.json` (21 source rows).
- [x] [`tests/workspace/nodes.test.mjs`](workspace/nodes.test.mjs) directly asserts JSX attribute parsing and metadata resolution, import removal, fenced YAML records with quote-prefix stripping, assignment syntax, JS-like bare scalar quoting, empty-graph fallback, malformed input passthrough, unrecognized text passthrough, payload key ordering/escaping, encode/decode round trips, and decoder failure/non-array handling.
- Scope limit: these deterministic Node tests exercise the parser and serializer contracts through the built module. They do not prove the rendered Nodes component, editor persistence, or browser interactions. Historical Website names `fmtNodesSrc` and `nodesPayload` are absent from this current module and are not treated as current Docs behavior.

## Current owner: `src/lib/workspace/navigation.ts and src/lib/workspace/tree.ts`

### Migrated task text from Website `astro/src/lib/workspace/routes.ts`

- [x] `buildRoute` and `parseRoute`: [`tests/workspace/runtime-shared.test.mjs`](./workspace/runtime-shared.test.mjs) covers default routes, host delegation, URL normalization, branch/leaf boundaries, and invalid-URL fallback. The historical `c` helper has no current declaration in the Docs source tree.

## Current owner: `src/lib/runtime/runtime.ts and src/lib/runtime/shared.ts`

### Migrated task text from Website `astro/src/lib/workspace/runtime.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. Candidate coverage: [`tests/astro/error-analysis/harness/jsx-dev-runtime.ts`](../tests/astro/error-analysis/harness/jsx-dev-runtime.ts).

## Current owner: `src/lib/runtime/shared.ts`

### Migrated task text from Website `astro/src/lib/workspace/text.ts`

- [x] `isEndpointVal`: [`tests/workspace/runtime-shared.test.mjs`](./workspace/runtime-shared.test.mjs) checks API endpoints, HTTP(S) URLs, case, whitespace, and negative forms. The migrated `fmtNodeTitle` and `escProps` names do not exist in the current Docs source tree. The separate current helper `toNodeLabel` has its own test.

## Current owner: `src/lib/types.ts and src/lib/types.ts`

### Migrated task text from Website `astro/src/lib/workspace/types.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/lib/runtime/content.ts`

### Migrated task text from Website `astro/src/lib/server/docs/content.ts`

- [ ] `isRec` (line 47): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `parseNodeList` (line 55): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `slice` (line 64): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `attrs` (line 76): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@79` (line 79): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `text` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `evalNode` (line 94): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@98` (line 98): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@112` (line 112): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@123` (line 123): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `textOf` (line 146): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@149` (line 149): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `unwrapCodeText` (line 163): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `codeJsxToFences` (line 171): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@172` (line 172): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@175` (line 175): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `canonicalBlockName` (line 185): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `escapeHtml` (line 199): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `nodeTag` (line 213): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `childNodes` (line 221): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `htmlSerialize` (line 232): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@236` (line 236): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@237` (line 237): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@240` (line 240): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `tableRowsFromHtml` (line 254): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@255` (line 255): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@257` (line 257): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@259` (line 259): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@263` (line 263): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@264` (line 264): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `htmlToMd` (line 266): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@269` (line 269): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@288` (line 288): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `htmlText` (line 290): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@324` (line 324): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@331` (line 331): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `tableHtml` (line 340): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `tableHtmlFromRows` (line 354): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@359` (line 359): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@361` (line 361): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `tableBlock` (line 380): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `key` (line 389): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `problemBlockFromNode` (line 397): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `inline` (line 414): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@425` (line 425): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `bodyFromChildren` (line 463): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `bodyFromNode` (line 468): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@494` (line 494): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `listBlocks` (line 501): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@503` (line 503): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@505` (line 505): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@506` (line 506): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@516` (line 516): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@525` (line 525): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@529` (line 529): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@536` (line 536): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `codeText` (line 552): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `parsePlainMdBody` (line 635): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `normTableRows` (line 647): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@652` (line 652): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@663` (line 663): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `normDocBody` (line 688): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@698` (line 698): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@720` (line 720): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@721` (line 721): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@727` (line 727): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@728` (line 728): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `normTableBlock` (line 743): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@767` (line 767): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `compactDocBody` (line 808): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@810` (line 810): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `hydrateMdBody` (line 813): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@815` (line 815): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@819` (line 819): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@821` (line 821): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@854` (line 854): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@880` (line 880): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@884` (line 884): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageKey` (line 922): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageString` (line 936): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageNumber` (line 947): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageBoolean` (line 958): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageArray` (line 970): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storageChoice` (line 983): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storedText` (line 996): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1002` (line 1002): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1010` (line 1010): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1018` (line 1018): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storedNestedBody` (line 1035): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1037` (line 1037): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `toStudioDocBody` (line 1044): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `validContentNesting` (line 1045): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1063` (line 1063): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1079` (line 1079): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1086` (line 1086): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1088` (line 1088): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storedCellBody` (line 1090): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `textSpan` (line 1091): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `plainCellBlock` (line 1092): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1102` (line 1102): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1110` (line 1110): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1127` (line 1127): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storedNode` (line 1128): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `handle` (line 1136): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1159` (line 1159): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1168` (line 1168): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `storedEdge` (line 1169): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `itemBlocks` (line 1218): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1220` (line 1220): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1222` (line 1222): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `parseMdBody` (line 1252): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1255` (line 1255): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `parseNodesTag` (line 1272): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `evalExpr` (line 1282): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `mdToDocBody` (line 1396): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1404` (line 1404): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `parseLooseContainerBody` (line 1422): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).
- [ ] `callback@1428` (line 1428): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/content.test.ts`](../tests/astro/content/content.test.ts).

## Current owner: `src/lib/types.ts and src/lib/runtime/action-proxy.ts`

### Migrated task text from Website `astro/src/lib/server/docs/delete.ts`

- [ ] `deleteDocsNode` (line 35): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `callback@38` (line 38): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@39` (line 39): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@40` (line 40): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@41` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@41` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@43` (line 43): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@57` (line 57): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@60` (line 60): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/workspace/` and `src/components/workspace-demo-fixture.ts`

### Migrated task text from Website `astro/src/lib/server/docs/local-development.ts`

- [ ] `folderName` (line 21): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@25` (line 25): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `folderId` (line 27): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@29` (line 29): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@45` (line 45): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@45` (line 45): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@46` (line 46): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@47` (line 47): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `localDevelopmentAsset` (line 60): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@62` (line 62): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `isLocalDevelopmentId` (line 73): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@78` (line 78): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `localDevelopmentSegments` (line 86): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@87` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@87` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `localDevelopmentTree` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@103` (line 103): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@109` (line 109): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `localDevelopmentDocument` (line 129): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@137` (line 137): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@138` (line 138): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@142` (line 142): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@143` (line 143): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@149` (line 149): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/lib/types.ts and src/lib/runtime/action-proxy.ts`

### Migrated task text from Website `astro/src/lib/server/docs/read.ts`

- [ ] `callback@62` (line 62): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `execute` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@78` (line 78): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resolveAccess` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normSrcStage` (line 113): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@121` (line 121): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `cId` (line 129): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normEditorSrc` (line 137): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@147` (line 147): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `canonicalizeSrc` (line 160): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@162` (line 162): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `renderSrc` (line 174): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `get` (line 182): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `callback@183` (line 183): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `get` (line 207): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `callback@208` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@220` (line 220): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@236` (line 236): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `list` (line 260): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@265` (line 265): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `nav` (line 268): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@297` (line 297): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@299` (line 299): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `getPerm` (line 332): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `stringField` (line 339): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@383` (line 383): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@383` (line 383): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `keepNode` (line 384): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@388` (line 388): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `files` (line 392): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@396` (line 396): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@403` (line 403): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `entries` (line 407): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@408` (line 408): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `docs` (line 412): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `folder` (line 428): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `folderEntries` (line 432): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@437` (line 437): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@440` (line 440): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@456` (line 456): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@464` (line 464): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `attachments` (line 475): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@476` (line 476): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@477` (line 477): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@480` (line 480): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@488` (line 488): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `fmtAttchs` (line 496): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@497` (line 497): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `pickBestDoc` (line 545): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@546` (line 546): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@547` (line 547): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@555` (line 555): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resolvePath` (line 566): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@567` (line 567): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `document` (line 574): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@576` (line 576): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@607` (line 607): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@609` (line 609): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@611` (line 611): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `pdf` (line 641): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@643` (line 643): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@649` (line 649): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `website` (line 659): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@661` (line 661): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `youtube` (line 680): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@682` (line 682): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@685` (line 685): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@687` (line 687): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `body` (line 697): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `editor` (line 698): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `canonical` (line 701): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `render` (line 704): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `get` (line 707): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `des` (line 710): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ser` (line 713): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `val` (line 716): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `fmt` (line 725): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@745` (line 745): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@765` (line 765): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@765` (line 765): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@771` (line 771): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@776` (line 776): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@790` (line 790): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@794` (line 794): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `source` (line 808): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@816` (line 816): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@818` (line 818): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@819` (line 819): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@831` (line 831): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@832` (line 832): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@833` (line 833): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@835` (line 835): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@837` (line 837): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@842` (line 842): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@843` (line 843): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@844` (line 844): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@845` (line 845): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@847` (line 847): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@848` (line 848): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@853` (line 853): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@854` (line 854): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@855` (line 855): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@856` (line 856): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `tsdocs` (line 876): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@877` (line 877): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@880` (line 880): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@880` (line 880): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `walk` (line 884): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@885` (line 885): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@901` (line 901): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `walk` (line 903): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@904` (line 904): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@911` (line 911): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@919` (line 919): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@923` (line 923): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `pathname` (line 934): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `segs` (line 937): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `node` (line 940): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `fmt` (line 942): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `name` (line 943): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `path` (line 955): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `title` (line 959): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `extract` (line 962): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@963` (line 963): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `map` (line 977): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@989` (line 989): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `verify` (line 994): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@996` (line 996): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `file` (line 998): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `entry` (line 1005): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `isHistoryRec` (line 1023): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `isVerEntry` (line 1031): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `verBody` (line 1040): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `latestVer` (line 1056): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1058` (line 1058): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `snapshotBody` (line 1069): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `leafHistory` (line 1078): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1081` (line 1081): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1085` (line 1085): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1085` (line 1085): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `wipe` (line 1102): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `enforce` (line 1116): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1124` (line 1124): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `cId` (line 1134): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1135` (line 1135): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `add` (line 1167): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1171` (line 1171): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1172` (line 1172): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1175` (line 1175): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1176` (line 1176): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1179` (line 1179): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1182` (line 1182): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1183` (line 1183): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1189` (line 1189): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1192` (line 1192): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1194` (line 1194): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1194` (line 1194): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1196` (line 1196): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `findUrl` (line 1208): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.

## Current owner: `src/lib/types.ts and src/lib/types.ts`

### Migrated task text from Website `astro/src/lib/types/docs-page.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. No direct test file is linked yet.

## Current owner: `src/lib/types.ts and src/lib/types.ts`

### Migrated task text from Website `astro/src/lib/types/docs.ts`

- [ ] File behavior: execute or compile this source, including expected output and failure handling. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).

## Current owner: `src/lib/types.ts and src/lib/runtime/action-proxy.ts`

### Migrated task text from Website `astro/src/pages/api/docs.ts`

- [ ] `callback@42` (line 42): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `ALL` (line 61): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@64` (line 64): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `esc` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@91` (line 91): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@97` (line 97): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@103` (line 103): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@103` (line 103): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).
- [ ] `callback@107` (line 107): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/docs/docs.test.ts`](../tests/docs/docs.test.ts).

## Current owner: `src/components/docs/blocks.tsx (NodesBlock)`

### Migrated task text from Website `astro/src/pages/docs/_custom/Visualize.tsx`

- [ ] `Visualize` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@46` (line 46): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@49` (line 49): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@51` (line 51): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@59` (line 59): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@72` (line 72): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@80` (line 80): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@83` (line 83): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@95` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable and docs/developer/fixture/data-table/`

### Migrated task text from Website `astro/src/pages/docs/_custom/data.ts`

- [ ] `isStr` (line 74): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `norm` (line 82): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `isPath` (line 95): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `normPath` (line 106): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `toTemplate` (line 117): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `formatQuiz` (line 128): Render each state; check interactions, accessibility, loading, and error behavior. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `isChoiceQuestion` (line 139): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `isKeywordQuestion` (line 150): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `isQuizDoc` (line 169): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `callback@170` (line 170): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `parseQuiz` (line 180): Test valid, malformed, empty, and boundary input; assert exact output or error. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `toQuestion` (line 197): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `labelOf` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `readApi` (line 219): Test found, missing, unauthorized, and upstream-failure results. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).
- [ ] `callback@221` (line 221): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/data-client.test.ts`](../tests/astro/content/data-client.test.ts).

## Current owner: `src/components/datatable/components/field/DialogCells.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/Cells.tsx`

- [ ] `cell` (line 41): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `col` (line 42): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `row` (line 43): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `focusSel` (line 57): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `matchesCellBy` (line 72): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasSelCellBy` (line 86): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@87` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `cellRectRangeBy` (line 102): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@104` (line 104): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@105` (line 105): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@113` (line 113): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@113` (line 113): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@115` (line 115): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `moveSelBy` (line 135): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `selCells` (line 161): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `clearedVal` (line 171): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `stimulusPreview` (line 179): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `monthDate` (line 187): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Empty` (line 196): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `copyVal` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `clickSelBy` (line 239): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@252` (line 252): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Cell` (line 267): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@282` (line 282): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@283` (line 283): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@284` (line 284): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@287` (line 287): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `focusCell` (line 297): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `patch` (line 315): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@315` (line 315): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `focus` (line 322): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `startEdit` (line 328): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@334` (line 334): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@348` (line 348): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@349` (line 349): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@354` (line 354): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@358` (line 358): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@362` (line 362): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@366` (line 366): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@386` (line 386): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@392` (line 392): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@396` (line 396): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@407` (line 407): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@414` (line 414): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@425` (line 425): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@446` (line 446): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@452` (line 452): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `DateSelect` (line 472): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@490` (line 490): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@491` (line 491): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `close` (line 497): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `shiftMonth` (line 507): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@510` (line 510): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@511` (line 511): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@520` (line 520): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@530` (line 530): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@548` (line 548): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@551` (line 551): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@561` (line 561): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@565` (line 565): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@572` (line 572): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@574` (line 574): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@574` (line 574): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@577` (line 577): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@579` (line 579): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@579` (line 579): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@585` (line 585): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@589` (line 589): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@601` (line 601): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@604` (line 604): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@617` (line 617): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@630` (line 630): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `ImgPreview` (line 654): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@658` (line 658): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@702` (line 702): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@705` (line 705): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@721` (line 721): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@725` (line 725): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@740` (line 740): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Field` (line 768): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@793` (line 793): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@800` (line 800): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@807` (line 807): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@824` (line 824): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@829` (line 829): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@848` (line 848): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@849` (line 849): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@859` (line 859): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@870` (line 870): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@886` (line 886): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@896` (line 896): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@922` (line 922): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@957` (line 957): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@958` (line 958): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@962` (line 962): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Tags` (line 981): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1000` (line 1000): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1009` (line 1009): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1017` (line 1017): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1019` (line 1019): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1033` (line 1033): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1036` (line 1036): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1037` (line 1037): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `DialogCell` (line 1063): Current public equivalent `DataTableDialogCell` opens from its button, renders the supplied data through its child callback, and closes through `setOpen(false)`; see `tests/datatable/browser/datatable.spec.ts`. This verifies interaction and callback wiring, not persistence.
- [x] `callback@1071` (line 1071): Current browser case asserts child callback data and closes the dialog through the supplied setter; see `tests/datatable/browser/datatable.spec.ts`.
- [x] `ToggleList` (line 1097): The public `DataTableToggleList` test asserts a locked item is disabled and an enabled item invokes `onToggle` with the same item and `checked: true`; see [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts). Consumer persistence remains a separate boundary.
- [ ] `callback@1115` (line 1115): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1121` (line 1121): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `AddSheet` (line 1143): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1146` (line 1146): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1148` (line 1148): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1155` (line 1155): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1158` (line 1158): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1179` (line 1179): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1182` (line 1182): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1191` (line 1191): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1194` (line 1194): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1202` (line 1202): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1203` (line 1203): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@1214` (line 1214): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/core/controller.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/Controller.tsx`

- [ ] `useTablePipeline` (line 55): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@57` (line 57): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@60` (line 60): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `resolveVal` (line 61): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@63` (line 63): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `transformVal` (line 66): Render each state; check interactions, accessibility, loading, and error behavior. No direct test file is linked yet.
- [ ] `callback@69` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@69` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@69` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@74` (line 74): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@75` (line 75): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@76` (line 76): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@96` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `useTableBaseline` (line 122): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@123` (line 123): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@138` (line 138): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@150` (line 150): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@151` (line 151): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@152` (line 152): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@155` (line 155): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `useTableState` (line 179): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@185` (line 185): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@186` (line 186): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@188` (line 188): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@189` (line 189): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@191` (line 191): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@192` (line 192): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@196` (line 196): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `useTableHistory` (line 218): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@242` (line 242): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@249` (line 249): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@251` (line 251): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@251` (line 251): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@258` (line 258): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@260` (line 260): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@262` (line 262): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@268` (line 268): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@269` (line 269): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@272` (line 272): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@274` (line 274): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@278` (line 278): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@279` (line 279): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@282` (line 282): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@284` (line 284): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `useDataTableCtrl` (line 310): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@313` (line 313): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@314` (line 314): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@315` (line 315): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@335` (line 335): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@337` (line 337): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@345` (line 345): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@346` (line 346): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@348` (line 348): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@354` (line 354): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@355` (line 355): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@364` (line 364): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@369` (line 369): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@376` (line 376): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@380` (line 380): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@382` (line 382): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@391` (line 391): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@394` (line 394): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@410` (line 410): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@411` (line 411): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@416` (line 416): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@430` (line 430): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@431` (line 431): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@432` (line 432): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@437` (line 437): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@440` (line 440): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@465` (line 465): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@478` (line 478): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onColumnOrderChange` (line 494): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@495` (line 495): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onColumnVisibilityChange` (line 497): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@498` (line 498): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onColumnSizingChange` (line 500): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@501` (line 501): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onPaginationChange` (line 503): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@504` (line 504): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSortingChange` (line 506): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@516` (line 516): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@523` (line 523): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@529` (line 529): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@531` (line 531): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@535` (line 535): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@538` (line 538): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@540` (line 540): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@545` (line 545): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@546` (line 546): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@547` (line 547): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@549` (line 549): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@550` (line 550): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@551` (line 551): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@552` (line 552): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@559` (line 559): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@559` (line 559): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@561` (line 561): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@562` (line 562): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@565` (line 565): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@566` (line 566): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@566` (line 566): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@567` (line 567): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@569` (line 569): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@572` (line 572): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@573` (line 573): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@575` (line 575): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@580` (line 580): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@584` (line 584): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@588` (line 588): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@595` (line 595): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@599` (line 599): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@606` (line 606): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `setFilter` (line 614): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@621` (line 621): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `duplicateRec` (line 621): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@627` (line 627): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/components/table/Toolbar.tsx and src/components/datatable/editor/interface.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/Controls.tsx`

- [ ] `callback@39` (line 39): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `createSignature` (line 52): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `callback@55` (line 55): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@56` (line 56): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normMutations` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@72` (line 72): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@76` (line 76): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@88` (line 88): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@93` (line 93): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `toComparableInterface` (line 106): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@112` (line 112): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `normUi` (line 128): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@133` (line 133): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@134` (line 134): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `hasChanges` (line 147): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@155` (line 155): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@160` (line 160): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@161` (line 161): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Filter` (line 206): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@217` (line 217): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@222` (line 222): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `suggest` (line 235): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@255` (line 255): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@255` (line 255): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@255` (line 255): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@262` (line 262): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@267` (line 267): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@275` (line 275): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@281` (line 281): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@285` (line 285): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@289` (line 289): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `wrap` (line 309): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@314` (line 314): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@315` (line 315): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@326` (line 326): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@327` (line 327): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@329` (line 329): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@336` (line 336): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@336` (line 336): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@338` (line 338): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@339` (line 339): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@339` (line 339): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@340` (line 340): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@351` (line 351): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@359` (line 359): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@365` (line 365): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@366` (line 366): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@370` (line 370): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@380` (line 380): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@384` (line 384): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `SaveControls` discard and save routing: [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts) exercises the registered test route and asserts baseline restoration for draft data, filter, columns, interface, and cache; preserved sort/page/collapsed state; pre-reset logging; deep-clone isolation; and the exact export payload. [`tests/datatable/unit/save.test.mjs`](./datatable/unit/save.test.mjs) covers normalized change detection. This does not cover remote persistence success/failure, conflicts, validation, retries, or auto-save.
- [ ] `callback@482` (line 482): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@488` (line 488): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@489` (line 489): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@500` (line 500): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@510` (line 510): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@534` (line 534): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [x] `Pager` (line 558): [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts) uses 201 rows to assert first/middle/last page links, visible ellipsis, row changes, and disabled Previous/Next boundaries. All 12 nested callbacks have individual source markers and owner-covered map rows linked to this rendered test. This covers pagination output/state transitions; consumer persistence is a separate boundary.
- [ ] `callback@572` (line 572): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@573` (line 573): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@574` (line 574): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@575` (line 575): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@576` (line 576): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@598` (line 598): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@599` (line 599): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@604` (line 604): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@614` (line 614): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@615` (line 615): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@627` (line 627): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@628` (line 628): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/editor/interface.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/Tabs.tsx`

- [ ] `useInterfaceEditor` (line 54): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@65` (line 65): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@68` (line 68): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@71` (line 71): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@72` (line 72): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@76` (line 76): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@78` (line 78): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@80` (line 80): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@83` (line 83): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@86` (line 86): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@107` (line 107): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@108` (line 108): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@109` (line 109): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@112` (line 112): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@116` (line 116): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@118` (line 118): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@125` (line 125): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@130` (line 130): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@134` (line 134): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@140` (line 140): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@144` (line 144): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@157` (line 157): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@166` (line 166): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@176` (line 176): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@178` (line 178): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@178` (line 178): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@179` (line 179): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@184` (line 184): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@190` (line 190): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@195` (line 195): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@200` (line 200): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@206` (line 206): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@207` (line 207): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@215` (line 215): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@217` (line 217): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@235` (line 235): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@245` (line 245): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@246` (line 246): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@251` (line 251): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@252` (line 252): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@287` (line 287): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@311` (line 311): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `add` (line 317): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@333` (line 333): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@333` (line 333): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `DataInterface` (line 353): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@360` (line 360): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@367` (line 367): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `SchemaRow` (line 397): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@413` (line 413): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@415` (line 415): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@427` (line 427): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@436` (line 436): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@445` (line 445): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@445` (line 445): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@458` (line 458): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@461` (line 461): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@465` (line 465): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@483` (line 483): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `SchemaEditor` (line 503): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@513` (line 513): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@514` (line 514): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@516` (line 516): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@524` (line 524): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@527` (line 527): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@535` (line 535): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@539` (line 539): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@540` (line 540): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@549` (line 549): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@549` (line 549): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@550` (line 550): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@552` (line 552): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@552` (line 552): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@556` (line 556): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `filter` (line 557): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@557` (line 557): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `SourcesEditor` (line 586): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `onRename` (line 635): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@644` (line 644): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@657` (line 657): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@663` (line 663): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@664` (line 664): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@677` (line 677): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@691` (line 691): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@695` (line 695): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@708` (line 708): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@721` (line 721): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@733` (line 733): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `a` (line 746): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `a` (line 747): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@748` (line 748): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `action` (line 755): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `action` (line 756): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@757` (line 757): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@765` (line 765): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@774` (line 774): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@791` (line 791): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@801` (line 801): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@802` (line 802): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@809` (line 809): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@822` (line 822): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@833` (line 833): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@850` (line 850): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@856` (line 856): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@865` (line 865): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@876` (line 876): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@887` (line 887): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@888` (line 888): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@897` (line 897): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@900` (line 900): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@907` (line 907): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@927` (line 927): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@927` (line 927): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@937` (line 937): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@942` (line 942): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@953` (line 953): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).
- [ ] `callback@958` (line 958): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/problem/problem-tabs.spec.ts`](../tests/astro/content/terra-content/problem/problem-tabs.spec.ts).

## Current owner: `src/components/datatable/editor/view.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/View.tsx`

- [ ] `ViewEditor` (line 61): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@67` (line 67): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@74` (line 74): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@77` (line 77): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@78` (line 78): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@81` (line 81): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `setView` (line 89): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@90` (line 90): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@90` (line 90): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@96` (line 96): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@102` (line 102): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@104` (line 104): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@111` (line 111): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@112` (line 112): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `setGroup` (line 121): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@122` (line 122): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `setLabel` (line 130): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@133` (line 133): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@142` (line 142): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@149` (line 149): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@152` (line 152): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@164` (line 164): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@165` (line 165): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@174` (line 174): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@181` (line 181): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@182` (line 182): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@184` (line 184): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@197` (line 197): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@214` (line 214): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@219` (line 219): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@221` (line 221): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@241` (line 241): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@259` (line 259): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@276` (line 276): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@283` (line 283): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `MapImplementation` (line 308): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@314` (line 314): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `find` (line 320): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `callback@320` (line 320): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@321` (line 321): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@325` (line 325): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@329` (line 329): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@334` (line 334): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@339` (line 339): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@339` (line 339): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@341` (line 341): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `MapViewportController` (line 390): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@392` (line 392): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `MapResizer` (line 405): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@407` (line 407): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@408` (line 408): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@410` (line 410): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `DataMap` (line 424): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@429` (line 429): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@431` (line 431): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Grid` (line 456): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@489` (line 489): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@490` (line 490): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@494` (line 494): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `clear` (line 500): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@504` (line 504): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@510` (line 510): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@519` (line 519): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@523` (line 523): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@533` (line 533): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 541): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 549): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@553` (line 553): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@583` (line 583): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@585` (line 585): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@600` (line 600): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@611` (line 611): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@626` (line 626): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 634): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@636` (line 636): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@637` (line 637): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 645): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@647` (line 647): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@648` (line 648): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 656): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@657` (line 657): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 664): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@667` (line 667): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@667` (line 667): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 673): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@676` (line 676): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@676` (line 676): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `onSelect` (line 682): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@683` (line 683): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@686` (line 686): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@716` (line 716): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@721` (line 721): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@722` (line 722): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@731` (line 731): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@735` (line 735): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `getColId` (line 764): Test found, missing, unauthorized, and upstream-failure results. No direct test file is linked yet.
- [ ] `GroupCell` (line 783): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@817` (line 817): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `update` (line 832): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `createCols` (line 869): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `atEnd` (line 902): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@906` (line 906): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@911` (line 911): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@911` (line 911): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@913` (line 913): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@915` (line 915): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@915` (line 915): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@916` (line 916): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@917` (line 917): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@921` (line 921): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@922` (line 922): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@930` (line 930): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@931` (line 931): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `accessorFn` (line 940): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `cell` (line 941): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/datatable/DataTable.tsx and src/components/datatable/index.ts`

- [x] `DataTable`: [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts) asserts the public component renders toolbar/grid/pager content, shows fixture records, and sorts through the column menu. This covers composition and interaction, not consumer persistence. The component source and browser case are linked as `docs.datatable.component.compose` in `config/test-coverage.json`.

### Migrated task text from Website `astro/src/pages/docs/_custom/datatable/index.tsx`

- [ ] `TerraUserAvatar` (line 58): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `isManagedRow` (line 125): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `articleStatus` (line 139): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `updateRows` (line 158): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@159` (line 159): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `norm` (line 179): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `getRowMergeKey` (line 198): Test found, missing, unauthorized, and upstream-failure results. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `sortRows` (line 212): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `coerceSrcRows` (line 225): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@225` (line 225): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `toDomain` (line 234): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@237` (line 237): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `mergeNestedRecs` (line 259): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `toUserArray` (line 283): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@283` (line 283): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `createLifecycleHref` (line 292): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `getOrgId` (line 307): Test found, missing, unauthorized, and upstream-failure results. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `DataTable` (line 328): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `StaffView` (line 377): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@381` (line 381): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@387` (line 387): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@389` (line 389): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@394` (line 394): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@397` (line 397): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@399` (line 399): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@418` (line 418): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@422` (line 422): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@429` (line 429): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@443` (line 443): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@457` (line 457): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@465` (line 465): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@471` (line 471): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@471` (line 471): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@471` (line 471): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@472` (line 472): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@477` (line 477): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@483` (line 483): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@485` (line 485): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@487` (line 487): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@488` (line 488): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@500` (line 500): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@501` (line 501): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@501` (line 501): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@503` (line 503): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@504` (line 504): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@508` (line 508): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@508` (line 508): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@510` (line 510): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@511` (line 511): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@511` (line 511): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@513` (line 513): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@526` (line 526): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@527` (line 527): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@527` (line 527): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@534` (line 534): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@535` (line 535): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@536` (line 536): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@544` (line 544): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@552` (line 552): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@573` (line 573): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `PermissionsLink` (line 592): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@599` (line 599): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `CrmView` (line 624): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@636` (line 636): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@638` (line 638): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@639` (line 639): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@655` (line 655): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@661` (line 661): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@663` (line 663): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@687` (line 687): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@692` (line 692): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@694` (line 694): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@698` (line 698): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@702` (line 702): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@703` (line 703): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@709` (line 709): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@748` (line 748): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@749` (line 749): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@749` (line 749): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@750` (line 750): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@757` (line 757): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@758` (line 758): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@761` (line 761): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@761` (line 761): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@775` (line 775): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@776` (line 776): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@794` (line 794): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@802` (line 802): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@806` (line 806): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@807` (line 807): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@808` (line 808): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@817` (line 817): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@820` (line 820): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@836` (line 836): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@837` (line 837): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@842` (line 842): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `accessorFn` (line 846): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `cell` (line 847): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@852` (line 852): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@861` (line 861): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@862` (line 862): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@868` (line 868): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `cell` (line 889): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@897` (line 897): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@901` (line 901): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@901` (line 901): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@903` (line 903): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@903` (line 903): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@903` (line 903): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@903` (line 903): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@910` (line 910): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@919` (line 919): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `'History.Outreach'` (line 926): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@931` (line 931): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `ToolbarView` (line 960): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `Socials` (line 1026): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1052` (line 1052): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1054` (line 1054): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1058` (line 1058): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1088` (line 1088): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1089` (line 1089): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1106` (line 1106): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1110` (line 1110): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1113` (line 1113): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1138` (line 1138): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1143` (line 1143): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1144` (line 1144): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1160` (line 1160): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1172` (line 1172): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1180` (line 1180): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1184` (line 1184): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1187` (line 1187): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1200` (line 1200): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1205` (line 1205): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1208` (line 1208): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1212` (line 1212): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1215` (line 1215): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1223` (line 1223): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1231` (line 1231): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1232` (line 1232): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1234` (line 1234): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `handleApproval` (line 1236): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1254` (line 1254): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1256` (line 1256): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1258` (line 1258): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1259` (line 1259): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1279` (line 1279): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1298` (line 1298): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1301` (line 1301): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1319` (line 1319): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1322` (line 1322): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1354` (line 1354): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1355` (line 1355): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1356` (line 1356): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1362` (line 1362): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1363` (line 1363): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1366` (line 1366): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1369` (line 1369): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1370` (line 1370): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1371` (line 1371): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1376` (line 1376): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).
- [ ] `callback@1377` (line 1377): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/astro/content/terra-content/harness/pages/index.astro`](../tests/astro/content/terra-content/harness/pages/index.astro).

## Current owner: `src/components/workspace/`

### Migrated task text from Website `astro/src/pages/docs/_custom/leaf.tsx`

- [ ] `Leaf` (line 39): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).
- [ ] `callback@42` (line 42): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).
- [ ] `callback@47` (line 47): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).
- [ ] `callback@53` (line 53): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).
- [ ] `callback@56` (line 56): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).
- [ ] `callback@87` (line 87): Test expected input/output, empty and boundary cases, and a relevant failure path. Candidate coverage: [`tests/migrations/legacy-leaf-tables.test.mjs`](../tests/migrations/legacy-leaf-tables.test.mjs).

## Current owner: `src/components/docs/quiz.tsx`

### Migrated task text from Website `astro/src/pages/docs/_custom/quiz.tsx`

- [ ] `List` (line 60): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@66` (line 66): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@68` (line 68): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@68` (line 68): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@69` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@69` (line 69): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@73` (line 73): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Quiz` (line 90): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `pathnameOf` (line 114): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Quiz` (line 129): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@131` (line 131): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@134` (line 134): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@142` (line 142): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `Run` (line 160): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@188` (line 188): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@188` (line 188): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@189` (line 189): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@197` (line 197): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@197` (line 197): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `o` (line 205): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `o` (line 206): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@206` (line 206): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `o` (line 207): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@207` (line 207): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `o` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@208` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@208` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@208` (line 208): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@209` (line 209): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `QuizView` (line 226): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@231` (line 231): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@234` (line 234): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@237` (line 237): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@238` (line 238): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@251` (line 251): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@262` (line 262): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@263` (line 263): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@272` (line 272): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@273` (line 273): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `QuizEditor` (line 298): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@300` (line 300): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@306` (line 306): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@311` (line 311): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@314` (line 314): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@317` (line 317): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `update` (line 328): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `callback@329` (line 329): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `updateQuestion` (line 337): Test successful mutation, duplicate/conflict, validation, and failed-write behavior. No direct test file is linked yet.
- [ ] `callback@338` (line 338): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@338` (line 338): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@356` (line 356): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@373` (line 373): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@394` (line 394): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@410` (line 410): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@418` (line 418): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@421` (line 421): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@421` (line 421): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@422` (line 422): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@422` (line 422): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@433` (line 433): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@434` (line 434): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@434` (line 434): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@443` (line 443): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@453` (line 453): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@455` (line 455): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@460` (line 460): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@462` (line 462): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@462` (line 462): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@462` (line 462): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@469` (line 469): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@472` (line 472): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@472` (line 472): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@473` (line 473): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@473` (line 473): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@479` (line 479): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@479` (line 479): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@482` (line 482): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@482` (line 482): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@488` (line 488): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@488` (line 488): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@489` (line 489): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@489` (line 489): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@507` (line 507): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@509` (line 509): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@514` (line 514): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.
- [ ] `callback@517` (line 517): Test expected input/output, empty and boundary cases, and a relevant failure path. No direct test file is linked yet.

## Current owner: `src/components/workspace/export.tsx`

- [x] `ExportDialog`: [`tests/workspace/browser/export.spec.ts`](./workspace/browser/export.spec.ts) verifies format/filter selection, merge disabling when its content type is excluded, the exact effective options and target passed to `onExport`, progress reporting, and control disabling while the async export is pending. The source marker maps this transaction to an executable browser assertion.
- Lesson: keep the export callback pending during the busy-state assertions; immediately resolving it would close the dialog before progress and disabled controls can be observed.
- Lesson: a disabled checkbox can retain internal state. Normalize option dependencies at the callback boundary so hidden selections cannot alter the produced export.
- Scope boundary: this checks dialog state and callback payload, not ZIP creation, host persistence, or download delivery.

## Current owner: `src/components/docs/heading.tsx`

- `tests/package/public-api.test.mjs` checks canonical Unicode normalization, non-Latin letters/numbers, and nested child text in the accessible label. The prior ASCII-only expression dropped meaningful characters from international headings; `toHeadingId` now uses NFC and Unicode letter/number classes.
- `tests/workspace/browser/navigation.spec.ts` checks the rendered permalink, clipboard success, table-of-contents navigation, and a rejected clipboard write with a visible error.
- Scope boundary: duplicate heading IDs and screen-reader behavior remain open. The helper normalizes each heading independently and does not allocate unique IDs for duplicates.

## Current owner: `src/site/src/components/DocsSiteSearch.tsx`

- All 20 runtime declarations are mapped to two published browser assertions in [`tests/site/browser/search.spec.ts`](./site/browser/search.spec.ts): clicking the Docs toolbar opens the dialog and ranks the Testing page; a 503 search-index response shows the unavailable state while keeping the dialog dismissible.
- The browser case caught a production wiring bug: the toolbar dispatches `docs:open-search` on `window`, so the search island must subscribe and clean up on `window` too.
- The failure test waits for `astro-island[component-export="DocsSiteIsland"]` to complete hydration before using the toolbar; SSR visibility alone can race the search listener. It verifies the exact 503 response, error state, dismissal, and reopening.
- Scope boundary: these cases cover the published desktop search surface and request failure. Other viewport layouts, keyboard shortcuts, and navigation after selecting a result remain unverified.

## Current owner: `src/components/datatable/components/field/DialogCells.tsx`

- All five runtime declarations are mapped in `config/test-coverage.json`: `DataTableDialogCell`, its open callback, `DataTableToggleList`, its row mapper, and its change callback.
- [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts) checks dialog data handoff and child close, plus locked, explicitly enabled, and default-enabled toggle rows with exact `onToggle` payloads. The fixture omits `disabled` on one row to exercise `getDisabled?.(item) ?? false`.
- Scope boundary: the tests assert the public component contract and callback payload; they do not prove consumer persistence or server behavior.

## Current owner: `src/site/src/components/mdx.tsx`

- All four runtime declarations are mapped: the page component, deterministic generator, question-count mapper, and sample question selector.
- [`tests/site/browser/quiz-demo.spec.ts`](./site/browser/quiz-demo.spec.ts) waits for the client island to hydrate, runs the real `/quiz-demo/` route, requests three questions with multiple-choice and keyword types, and asserts the deterministic result cycles Multiple choice, Keyword, Multiple choice.
- Lesson: a reusable quiz-workspace harness does not prove a demo route is composed and configured correctly. Keep one real-route assertion for the route adapter and its local fixture response.
- Scope boundary: this checks the demo's generated preview and deterministic local response; quiz execution and scoring remain owned by the shared quiz suite.

## Current owner: `src/components/datatable/components/table/Toolbar.tsx`

- All seven runtime declarations are mapped: the toolbar component, source and field row renderers, mapping formatter, visible-field filter and names, and view-group renderer.
- [`tests/datatable/browser/datatable.spec.ts`](./datatable/browser/datatable.spec.ts) opens the public Config dialog and asserts source name/type/count/merge policy/mapping, every schema field's visibility, hidden-field exclusion from visible columns, and the configured view group.
- The harness supplies a real read-only interface snapshot with one mapped source, one hidden field, and one group. This matters because clicking Config alone would miss the conditional branch and all of the projection logic.
- Scope boundary: editable DataInterface behavior, Add, and the empty-groups fallback remain separate Toolbar branches. SaveControls has explicit discard/change-detection/save-routing coverage; persistence outcomes and auto-save remain untested.

# Current source coverage slice: `bin/init.mjs`

- [x] `initDocsProject` copies the starter, validates destinations, preserves existing files, and handles install success/failure. [`tests/tooling/cli.test.mjs`](./tooling/cli.test.mjs) uses an isolated executable shim to assert the installer working directory, exact arguments, and reported exit failure.
- [x] The Promise executor callback has its own source marker and links only to install success/failure cases; this verifies that function-like callbacks are accounted for separately from the exported function.
- The targeted slice passes in the shared source-coverage validator. It does not close the broader CLI or repository source inventory.

# Current source coverage slice: `src/components/datatable/class-names.ts`

- [x] Exact compact row and shrinkable scroll-area tokens are asserted independently in [`tests/datatable/unit/class-names.test.mjs`](./datatable/unit/class-names.test.mjs) and linked in `config/test-coverage.json`.
- Evidence is limited to the exported class-string contract. These assertions do not prove every consuming component renders those classes; retain rendered component checks for actual UI wiring.

## Current source coverage slice: workspace toolbar fallback

- [x] `toolbarFocusValue` now has an assertion for the legacy `data-block="table"` path when `data-docs-editor-block` is absent, linked as `docs.workspace.toolbar.data-attribute-fallback` in `config/test-coverage.json`.
- The test covers attribute fallback and normalization only; it does not verify selection updates in a mounted editor or browser focus behavior. The existing mapped row remains one function contract, with a fourth direct test identity.

# Current source coverage slice: `src/lib/flow/powerSource.ts`

- [x] `withPowerSrcPositions` uses the last question title when duplicate `_id` values occur, and treats a missing question title as trailing content. The regression case in [`tests/flow/power-source.test.mjs`](./flow/power-source.test.mjs) asserts both positions and confirms the input graph remains unchanged; the source contract links the case under the existing function row.
- Scope boundary: this verifies deterministic row placement from question metadata, not graph editing or persisted layout.

# Current source coverage slice: `src/components/flow/_chrome.tsx`

- [x] `getGroupId` covers parent precedence, embedded IDs, invalid data, and missing IDs; `getNodeSize` covers type defaults, measured/style precedence, invalid dimensions, custom defaults, and dynamic height.
- [x] `Handles` is rendered under `ReactFlowProvider`; assertions check all eight source/target positions, read-only visibility and pointer behavior, and editable handles. Both nested map callbacks have direct linked IDs because they independently generate handle types and positions.
- [x] `SkeletonCard` checks its selected element, forwarded accessible label, merged class, default presentation, and caller style overrides.
- Focused evidence: `node --test tests/flow/chrome.test.mjs tests/flow/power-source.test.mjs` passed 8/8; `pnpm run test:source-coverage` validated 318 rows across 48 scopes; `pnpm exec tsc --noEmit -p config/tsconfig.json` passed.
- Scope boundary: static React rendering checks the component output contract, not browser layout, React Flow interaction, or error-boundary reporting. The bounded source map remains partial; adding this file does not imply repository-wide coverage.

# Current source coverage slice: `src/site/src/components/DocsSiteIsland.tsx`

- [x] `DocsSiteIsland` is mapped to [`tests/site/island.test.mjs`](./site/island.test.mjs): Vite SSR loads the TSX source; assertions check workspace prop forwarding, search base forwarding, boundary name, error reporter arguments, fallback role/label/copy, and reload action.
- [x] The four source declarations (composition, reporter callback, fallback callback, reload callback) have individual markers and behavior rows in `config/test-coverage.json`. Published tests in [`tests/site/browser/search.spec.ts`](./site/browser/search.spec.ts) continue to own hydrated search behavior.
- Scope boundary: this contract test directly invokes the reporter and fallback functions; it does not cause a React render exception or prove `@terra-symposium/boundaries` capture/reset mechanics. Those belong to the boundaries package. Docs coverage remains a bounded subset, not a claim that every repository source function has a test.
