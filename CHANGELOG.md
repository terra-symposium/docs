# @terra-symposium/docs

## 0.8.3

### Patch Changes

- Use measured node dimensions when laying out flow diagrams and convert layout centers to node positions.

## 0.8.0

### Minor Changes

- Add a hosted PostgreSQL Docs runtime with shared Terra authentication and warrant-based administration.

## 0.7.0

### Minor Changes

- d047ccf: Use shared Styling alerts for Docs callouts and shared code blocks for published Markdown.

### Patch Changes

- Publish the current shared styling alert callouts with the complete Astro site layout dependencies.

## 0.6.15

### Patch Changes

- Include the source module imported by the published Astro site layout so consumer sites can load without local cache workarounds.

## 0.6.14

### Patch Changes

- Restore the page title H1 in the document header in view mode; keep duplicate H1 filtering limited to README-backed main content.

## 0.6.13

### Patch Changes

- Show the README-backed home title in the main reading column and omit only its duplicate opening H1 from body content.
- Keep sidebar labels fully opaque when a different tree is selected.

## 0.6.12

### Patch Changes

- Hide the document title heading in view mode.
- Keep the development library output in place during rebuilds so a running Astro server cannot race with output deletion.

## 0.6.11

### Patch Changes

- Hide the document title heading in view mode.

## 0.6.5

### Patch Changes

- Fix the published 404 component import so generated Docs sites can load the route.

## 0.6.4

- Restore the current Docs renderer and workspace from the newer main history.
- Route repository Markdown through one Docs rendering pipeline, including callouts and tables.
- Share private-page visibility between navigation and search, and package the authoring routes.

## 0.4.39

### Patch Changes

- Share image rendering across Docs and its consumers, leaving definition behavior to each implementation.

## 0.4.38

### Patch Changes

- Share standard Portable Text paragraph, heading, and code rendering with consumers.

## 0.4.36

### Patch Changes

- Improve Docs workspace navigation and update the favicon to follow the active page hue.

## 0.4.35

### Patch Changes

- Resolve published Docs site imports from compiled package files so the site does not depend on omitted repository source modules.

## 0.4.34

### Patch Changes

- Load the packaged Docs workspace from its compiled distribution so published site builds do not depend on source files that are absent from the package.

## 0.4.33

### Patch Changes

- Include the static workspace source used by the packaged Docs site entry point.

## 0.4.32

### Patch Changes

- Fix the published Markdown accordion renderer to use the current Docs styling.
- e6b0aa8: Keep the live Docs stylesheet and compiled modules available during source rebuilds.
- a80efa4: Rebuild local Docs source changes and reload the development site automatically.
- 7b4ee4b: Keep local Docs navigation aligned with the active URL and apply the Docs theme to the not-found page.

## 0.4.31

### Patch Changes

- Load the shared 404 component from the compiled package so every consumer can build its Docs site.

## 0.4.30

### Patch Changes

- Own the not-found route in the Docs site configuration, reject host 404 overrides, and return visitors to a documentation page.

## 0.4.29

### Patch Changes

- Serialize tabs and accordions with blank lines around their Markdown bodies so formatting keeps the delimiters separate.

## 0.4.28

### Patch Changes

- Load the published Nodes renderer from the files included in the npm package.

## 0.4.27

### Patch Changes

- Render authored `<Nodes>` diagrams in published MDX pages with their graph data, and verify the result in the browser fixture.

## 0.4.26

### Patch Changes

- Accept authored `<CodeBlock>` components and preserve inline backtick code as inline text. Document the block syntax and convert the Docs examples.

## 0.4.24

### Patch Changes

- Add a language header and copy control to highlighted MDX code fences in published Docs pages.

## 0.4.23

### Patch Changes

- 8910f36: Give document content more space below the sticky toolbar in every Docs view.
- 68f3004: Route nested Docs render failures through the shared reporting boundary.

## 0.4.16

### Patch Changes

- Use the consumer's React dispatcher during static rendering so table and node blocks build reliably.

## 0.4.15

### Patch Changes

- Render tables with Styling's read-only data table and diagrams with the existing Nodes component. Preserve rich table cells, styles in packaged sites, and consumer React resolution.

## 0.4.11

### Patch Changes

- Render Markdown tabs and accordions with the shared Styling components and remove the parallel structured authoring path. Preserve legacy structured content by converting it to canonical Markdown.

## 0.4.10

### Patch Changes

- Update the starter template to use the current Docs package release.

## 0.4.9

### Patch Changes

- Render tabs and accordions in published pages and editor previews through the shared Markdown renderer, and export the missing code-block regular expression used by consumers.

## 0.4.8

### Patch Changes

- Include the shared regex module required by the published Docs CLI.

## 0.4.7

### Patch Changes

- Match the case-sensitive npm trusted publisher identity to GitHub's canonical repository name.

## 0.4.6

### Patch Changes

- Correct the repository URL metadata used by npm trusted publishing.

## 0.4.5

### Patch Changes

- Render Markdown tabs and accordions through the shared Styling components in every Docs view.

## 0.4.0

### Minor Changes

- Support full agent trees under docs/agents as a configurable Docs section, with SKILL.md routed as each skill folder's index.

### Patch Changes

- 8b51562: Apply Docs CLI options before configuring the generated site output.
- Align the page header, toolbar, and content spacing; unify quote styling, preserve list spacing, and compact the table of contents.

## 0.3.0

### Minor Changes

- 62c55f6: Add host-configurable leaf quiz generation, review, and multi-step quiz rendering.

### Patch Changes

- Make the on-page navigation compact and align the full-width toolbar with the document content.

## 0.2.1

### Patch Changes

- Use the shared command dialog for documentation search, tighten the page table of contents and toolbar, and give section menus an opaque theme surface.

## 0.2.0

### Minor Changes

- 2a8a945: Add a read-only PNG export button to Nodes diagrams.

### Patch Changes

- Fix Docs workspace layout, section select styling, and prose width and heading spacing.

## 0.1.82

### Patch Changes

- Use one shared, viewport-centered not-found page across generated Docs sites.
- Navigate between static Docs leaves as full document links so the current page content is not applied to a sibling route.

## 0.1.81

### Patch Changes

- 5982803: Resolve package-owned Astro runtime imports in content-only consumer repositories.

## 0.1.80

### Patch Changes

- Resolve the package-owned Astro runtime and dependencies from consumer repositories so content-only Docs builds do not require duplicate Astro installs.
- Use the shared hygiene release for the package build boundary check.

## 0.1.78

### Patch Changes

- Keep the shared Docs interface visible when a client island fails to hydrate, using the reusable Standards Astro boundary.
- Pre-bundle `bezier-easing` as a root dependency so consumer Vite apps can hydrate the hue and workspace runtime consistently.

## 0.1.77

### Patch Changes

- Add a reusable skills inventory component and generate its repository-local skill cache during Docs builds.
- Fix section hue inheritance and refine the shared Docs navigation and controls.
- Pre-bundle the Docs shell's nested React dependencies so its published client islands hydrate in consumer repositories.

## 0.1.74

### Patch Changes

- bd67dce: Restore read-only leaf description controls and keep consumer artifacts in sync with the shared workspace.
- Keep static Markdown and MDX pages visible during Astro rendering and hydrate the shared Docs reader without leaving its editor transition loader active.

## 0.1.71

### Patch Changes

- Add a host-owned View slot that renders before the canonical document body.
- Preserve inline code marks inside nested Docs table cells when the editor uses the Sanity-compatible mark alias.

## 0.1.69

### Patch Changes

- Preserve inline LaTeX expressions when Markdown lexing splits their source across text and escape tokens.

## 0.1.68

### Patch Changes

- Keep optional leaf metadata such as contributors safe when local Docs navigation events omit it.

## 0.1.67

### Patch Changes

- Restore the original full-row selector in View mode while keeping Attachments compact beside its filters, and strengthen source-to-render parity checks.

## 0.1.66

### Patch Changes

- Keep the document mode selector intrinsically sized across all host instances.
- Strengthen source-to-render TOC parity for typographic quote variants.

## 0.1.65

### Patch Changes

- Resolve local Docs routes by their leaf node when a section and leaf share an ID.
- Keep host-provided table-of-contents labels separate from the active document title.

## 0.1.63

### Patch Changes

- Scope Docs utility styles to the Docs theme wrapper so host utility bundles cannot override responsive layout behavior.

## 0.1.62

### Patch Changes

- Use the pre-extraction Docs UI primitives from Styling and keep the mode selector full-width in View and compact in Attachments.

## 0.1.61

### Patch Changes

- Scope prose link colors to text links so section-hued diagram node colors remain visible, and preserve compact, indented list rendering and ordered-list starts in the packaged workspace.

## 0.1.60

### Patch Changes

- Refresh the shared Docs stylesheet so diagram text variants and section hue palettes render correctly in consuming repositories.

## 0.1.59

### Patch Changes

- 64e302e: Keep the active section and selected leaf synchronized when host navigation changes between repository-backed routes.
- 64e302e: Preserve ordered-list numbering across Markdown conversion and render thematic breaks as visible dividers in repository-backed pages.
- 64e302e: Render nested callouts and rich blocks inside grouped Markdown with independent parser scopes.
- Restore the original content-sized Docs mode selector across the shared workspace.
- 64e302e: Preserve Markdown and HTML images as structured content inside table cells while keeping readable table Markdown.
- 64e302e: Serialize nested callouts with safe deeper Markdown fences, render nested rich blocks recursively, and ignore visually empty Portable Text paragraphs during semantic round-trip checks.
- 64e302e: Serialize Sanity tables with readable Markdown cells while preserving rich cell content and avoiding Portable Text source dumps.
- Route Docs development servers through the shared Hygiene port-acquisition utility.

## 0.1.58

### Patch Changes

- Preserve ordered-list numbering across Markdown conversion and render thematic breaks as visible dividers in repository-backed pages.

## 0.1.57

### Patch Changes

- Render nested rich blocks inside grouped Markdown with independent parser scopes, and skip YAML parsing for grouped Markdown payloads.

## 0.1.56

### Patch Changes

- Serialize nested callouts with safe deeper Markdown fences, render nested rich blocks recursively, and ignore visually empty Portable Text paragraphs during semantic round-trip checks.

## 0.1.55

### Patch Changes

- Serialize Sanity tables with readable Markdown cells, preserving rich cell content without Portable Text source dumps.

## 0.1.54

### Patch Changes

- Render raw Markdown thematic breaks as visible document dividers instead of source code.

## 0.1.53

### Patch Changes

- Keep the active section and selected leaf synchronized when host navigation changes between repository-backed routes.

## 0.1.52

### Patch Changes

- Preserve Markdown and HTML images as structured content inside table cells while keeping readable table Markdown.

## 0.1.51

### Patch Changes

- Preview local text attachments by recognizing their display names and resolving adjacent file paths from the owning document.

## 0.1.50

### Patch Changes

- Preserve multiline inline-code marks in readable Markdown tables.

## 0.1.49

### Patch Changes

- Keep nested grouped content readable in Markdown when its blocks round-trip faithfully, preserve plain emails and URLs in table cells without auto-linking them, and serialize multi-paragraph plain-text cells as readable tables.

## 0.1.48

### Patch Changes

- Keep nested accordion and tab content readable as Markdown when its rich blocks can be represented faithfully, and prevent plain table-cell emails and URLs from becoming unintended links.

## 0.1.47

### Patch Changes

- Serialize structured Docs content as readable YAML directives when ordinary Markdown would lose source fields, and render Portable Text fallback blocks as document content.

## 0.1.46

### Patch Changes

- Preserve table cells with nested Portable Text as rich table blocks when plain GFM would lose their structure, and keep overlapping inline marks lossless when Markdown delimiters are ambiguous.

## 0.1.45

### Patch Changes

- Associate tab panels with their triggers, hide inactive panels, and keep duplicate-title accordion items independent.

## 0.1.44

### Patch Changes

- Skip compound-group and self-loop edges in Dagre's position-only graph so authored diagram edges and nodes continue to render.
- Convert YouTube watch URLs into player URLs that can render in an iframe, preserving any requested start time.

## 0.1.43

### Patch Changes

- Import canonical Docs JSX blocks from exported Markdown and preserve adjacent legacy code blocks.
- 37dcac9: Add a host content slot to the local workspace for interactive page content.
- 37dcac9: Apply the shared hue palette to standalone remote Docs hosts so system and explicit dark themes work consistently.
- 37dcac9: Fit long document titles to the available header width.

## 0.1.37

### Patch Changes

- Include Styling's original global text rendering defaults in the published Docs stylesheet.

## 0.1.36

### Patch Changes

- Pre-bundle the Docs Astro island entrypoints and nested CommonJS dependencies so hosted instances hydrate reliably.
- Restore extracted Docs tree operations, metadata boundaries, browser parity coverage, and shared Astro dependency optimization for the portable host adapter.
- Optimize the Portable Text, Carbon icon, and React Flow dependency entrypoints used by Docs Astro islands.
- Pre-bundle the editor's nested external-store shims for Astro React islands so installed Docs consumers hydrate consistently.
- Explicitly optimize Styling's CommonJS easing dependency for Astro React islands.
- Pre-bundle the shared Styling peer and its runtime dependencies in Astro React islands.
- Preserve Terra rich text when serializing nested blocks and restore editable Markdown imports for common tables, lists, images, callouts, and math.

## 0.1.26

### Patch Changes

- Compile Docs and Styling utilities in one cascade so responsive primitive variants retain their original precedence.

## 0.1.25

### Patch Changes

- 01f8a35: Restore package exports, site builds, and tests after organizing the Docs source tree.
- Keep the published Docs artifact aligned with its restored runtime styles and browser coverage.
- 1a37827: Restore read-only leaf description controls and keep consumer artifacts in sync with the shared workspace.
