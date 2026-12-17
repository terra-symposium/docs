---
name: docs-tree-hygiene
description: Audit and standardise Docs navigation and attachment names before renaming.
skill: true
metadata:
  related-files:
    - scripts/hygiene/tree/cli.mjs
    - docs/1-developer/2-maintenance/4-tree-hygiene-guide.mdx
    - docs/0-consumer/1-authoring/0-tree/SKILL.md
---

# Docs tree hygiene

## Review and apply

1. Inspect the repository status and preserve unrelated work.
2. Audit the Docs tree's meaning and intended sibling order. Identify duplicate leaves, merge candidates, attachment directories and ownership, `index.md`/`index.mdx` leaves, and inbound local page or asset references.
3. Compare candidate duplicate pages and merge all unique material into the chosen canonical leaf. Remove only verified redundant copies. Make any intentional order corrections before using the fixer. The program cannot infer semantic equivalence or merge content.
4. Run `pnpm run docs:tree:check -- <docs-root> --references <repository-root>` and review the entire rename map and collision report. Resolve collisions or ambiguous ownership before proceeding.
5. Run `pnpm run docs:tree:fix -- <docs-root> --references <repository-root>` only after the semantic audit and merge are complete.
6. Review the mapping, working-tree diff, rewritten inbound links, and asset references. Search for stale paths and broken references, build the affected Docs site, and rerun check mode to confirm idempotence.

## Naming rules

Apply the current [consumer Tree rules](/0-consumer/1-authoring/0-tree/) for names, order, index leaves, data files, and attachments. Do not recreate those rules here; keep this skill focused on the safe review and fixer procedure.

## Limits

The fixer changes names and matching local links. It does not decide order, merge leaves, or determine whether two pages are duplicates. Do not use it as a substitute for the semantic audit.
