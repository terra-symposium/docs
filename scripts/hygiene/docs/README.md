# Docs Markdown sanitizer

## Overview

Run `pnpm run docs:sanitize` in this repository for the CI check. For a consumer, pass its authored Markdown root to `python3 scripts/hygiene/docs/cli.py check ROOT`. Use `fix ROOT` for safe edits, then check again and review the diff.

Checks cover delimiter blank lines, HTML break-tag normalisation to MDX-safe `<br />`, legacy `<CodeBlock>` and `<DocsBlock>` tags, obsolete `NodesBlock` import/export shims, content dividers, `<Nodes>` references to removed frontmatter, and absent, empty, or non-JSON diagram arrays. Break-tag fixes apply outside fenced examples. Diagram arrays belong inline in a live `<Nodes>` block, not YAML frontmatter. Check mode flags unused frontmatter diagram fields (including suffixed keys such as `process_nodes`); fix mode removes only fields no live `<Nodes>` block references. When a live block references frontmatter data, restore its arrays inline before removing the YAML fields. Fenced examples do not count as renderers. In `.md`, `nodes` and `edges` must be static JSON arrays inside JSX braces; the renderer does not evaluate JavaScript. Other frontmatter fields and code fences are preserved.

The fix mode consolidates the reusable temporary migration scripts: block-spacing normalization, literal code-tag conversion, and supported image, accordion, and node payload conversion. Recovery scripts that embedded specific Website or Systems archive paths were intentionally replaced by the missing-data check. Recover those diagrams from their original frontmatter or archive by hand; the sanitizer never fabricates data.

`--json` emits findings for other CI systems. `check` returns exit code 1 when it finds any problem.
