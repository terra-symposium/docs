# Changelog

Changes to docs are recorded here when a Changeset is released.

## 0.6.0

### Minor Changes

- Add the reusable `docs` CLI and Markdown site generator for repositories with a root `docs/` directory.

### Patch Changes

- 775269f: Build generated package files before running quality checks in the full verification script.
- Keep the documentation build and flow editor compatible with their declared dependencies, and render the 404 page through its imported component.
- a207e68: Standardize repository structure, release metadata, documentation, and verification entry points.
- 811a619: Render read-only tabs with the shared Styling primitives while retaining their existing labels and spacing.
- 516030a: Hide underscore-prefixed Markdown pages from the site navigation and search index.

## 0.5.10

- Move the table of contents into the main reading layout and remove the redundant section label from navigation.
- Exclude underscore-prefixed pages from navigation and search.
- Correct the published authoring documentation paths and exports.
- Update generated code blocks and read-only tabs to match the shared Styling components.
