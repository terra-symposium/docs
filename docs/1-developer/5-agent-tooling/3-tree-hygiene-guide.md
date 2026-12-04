---
title: Docs tree hygiene
description: Audit and standardise Docs navigation and attachment names.
---

## Repository utility

The consumer [Tree guide](/0-consumer/1-authoring/0-tree/) owns Docs navigation, ordering, and attachment naming rules. Apply those semantic rules before running this repository's mechanical fixer.

`scripts/hygiene/tree/cli.mjs` checks or applies the approved rename map. Check mode is read-only. Fix mode checks collisions, stages renames for case-only changes, and updates matching local links and asset references. `--references REPOSITORY` includes authored files outside the Docs content root.

```sh
pnpm run docs:tree:check -- docs --references .
pnpm run docs:tree:fix -- docs --references .
```

These commands target this repository's Docs tree. For another consumer project, replace `docs` and `.` with that project's Docs directory and repository root. The fixer does not merge pages, choose semantic order, rewrite arbitrary URLs, or update generated artifacts outside the reference scan; review the map and diff, then rerun check mode.
