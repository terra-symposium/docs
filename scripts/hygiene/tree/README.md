# Docs tree hygiene

## Overview

The tree fixer standardises navigation names and attachment names while updating matching local Markdown links, HTML `href`/`src` values, and CSS `url(...)` references.

```sh
node scripts/hygiene/tree/cli.mjs check docs
node scripts/hygiene/tree/cli.mjs fix docs
node scripts/hygiene/tree/cli.mjs check ../systems/docs --references ../systems
node scripts/hygiene/tree/cli.mjs fix ../systems/docs --references ../systems
```

Navigation siblings are ordered by their existing numeric prefixes, then by name when unnumbered. They are renumbered contiguously from zero, with the minimum prefix width for the number of siblings. Names become lowercase kebab-case. `index.md`, `index.mdx`, `SKILL.md`, and `quiz.json` retain their Docs conventions. A `SKILL.md` is a folder index for agent discovery. Attachments use lowercase kebab-case with `_` at the start.

Docs route validation rejects `index.md` and `index.mdx` only at tree and branch levels. Deeper leaf folders may use an index page, including when they also contain nested leaf pages.

`check` prints the proposed mapping and reports collisions without writing. `fix` preflights the whole mapping, aborts on a collision, updates local links and assets, then stages and applies the renames so case-only changes work on case-insensitive filesystems. `--references REPOSITORY` scans the repository for inbound links as well as the Docs tree. Generated `content`, `toc.json`, and `_audit` paths are excluded from that wider scan.

Before using `fix`, complete the semantic audit and any content merges described in [Docs tree hygiene](../../../docs/1-developer/2-maintenance/4-tree-hygiene-guide.mdx) and the Docs tree hygiene skill.
