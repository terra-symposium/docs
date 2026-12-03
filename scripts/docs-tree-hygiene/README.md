# Docs tree hygiene

The tree fixer standardises navigation names and attachment names while updating matching local Markdown links, HTML `href`/`src` values, and CSS `url(...)` references.

```sh
node scripts/docs-tree-hygiene/cli.mjs check docs
node scripts/docs-tree-hygiene/cli.mjs fix docs
node scripts/docs-tree-hygiene/cli.mjs check ../systems/docs --references ../systems
node scripts/docs-tree-hygiene/cli.mjs fix ../systems/docs --references ../systems
```

Navigation siblings are ordered by their existing numeric prefixes, then by name when unnumbered. They are renumbered contiguously from zero, with the minimum prefix width for the number of siblings. Names become lowercase kebab-case. `index.md`, `index.mdx`, and `quiz.json` retain their Docs conventions. Attachments use lowercase kebab-case with `_` at the start.

`check` prints the proposed mapping and reports collisions without writing. `fix` preflights the whole mapping, aborts on a collision, updates local links and assets, then stages and applies the renames so case-only changes work on case-insensitive filesystems. `--references REPOSITORY` scans the repository for inbound links as well as the Docs tree. Generated `content`, `toc.json`, and `_audit` paths are excluded from that wider scan.

Before using `fix`, complete the semantic audit and any content merges described in [Docs tree hygiene](../../docs/developer/agent-tooling/tree-hygiene-guide.md) and the Docs tree hygiene skill.
