---
title: Docs tree hygiene
description: Audit and standardise Docs navigation and attachment names.
---

## Names

Navigation names use lowercase kebab-case. Replace spaces and underscores with hyphens. Number each sibling sequence contiguously from zero in its intended order. Use the fewest prefix digits needed for the sequence: one digit for fewer than ten siblings, then two digits for ten or more (`.../8-...`, `.../9-...`, `.../09-...`, `.../10-...`). Do not retain gaps or unnecessary leading zeroes.

Keep `index.md` and `index.mdx` unnumbered as the index convention. Keep known leaf data such as `quiz.json` unprefixed. Attachments use lowercase kebab-case, begin with `_`, and have no numeric prefix (for example, `_lesson-plan.pdf`).

## Workflow

The fixer is mechanical. Before running it, audit the tree's meaning and order, duplicate pages, merge candidates, attachment ownership, and inbound links. Resolve semantic questions first: merge unique material into the chosen canonical page, remove redundant copies, and agree the intended sibling order. Do not expect the fixer to infer meaning or merge content.

Run the check to review the proposed map. Fix mode checks the complete rename map for collisions before writing, stages renames to support case-only changes, and updates matching local links and asset references. Pass `--references REPOSITORY` to include authored files outside the Docs tree.

```sh
pnpm run docs:tree:check -- ../systems/docs --references ../systems
pnpm run docs:tree:fix -- ../systems/docs --references ../systems
```

Review the printed mapping before fix mode. Afterwards inspect the Git diff, search for stale paths, check local asset references, and run the affected Docs site build. Run the fixer again in check mode to confirm the tree is normalised.

The fixer does not merge pages, choose semantic order, rewrite arbitrary URLs, or update generated artifacts outside the reference scan. Review any unresolved links manually.
