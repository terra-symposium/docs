---
name: docs-tree-hygiene
description: Audit and standardise Docs navigation and attachment names before renaming.
skill: true
metadata:
  related-files:
    - scripts/docs-tree-hygiene/cli.mjs
    - docs/developer/agent-tooling/tree-hygiene-guide.md
    - docs/consumer/1-usage/0-tree.md
---

# Docs tree hygiene

## Procedure

1. Inspect the repository status and preserve unrelated work.
2. Audit the Docs tree's meaning and intended sibling order. Identify duplicate leaves, merge candidates, attachment directories and ownership, `index.md`/`index.mdx` leaves, and inbound local page or asset references.
3. Compare candidate duplicate pages and merge all unique material into the chosen canonical leaf. Remove only verified redundant copies. Make any intentional order corrections before using the fixer. The program cannot infer semantic equivalence or merge content.
4. Run `pnpm run docs:tree:check -- <docs-root> --references <repository-root>` and review the entire rename map and collision report. Resolve collisions or ambiguous ownership before proceeding.
5. Run `pnpm run docs:tree:fix -- <docs-root> --references <repository-root>` only after the semantic audit and merge are complete.
6. Review the mapping, working-tree diff, rewritten inbound links, and asset references. Search for stale paths and broken references, build the affected Docs site, and rerun check mode to confirm idempotence.

## Naming rules

- Navigation components are lowercase kebab-case; spaces and underscores become `-`.
- Number siblings contiguously from zero in audited order, using the minimum width for the sibling count (`8-`, `9-`, `09-`, `10-` for a ten-item sequence).
- Keep `index.md` and `index.mdx` unnumbered and known data files such as `quiz.json` unchanged.
- Attachments use lowercase kebab-case with a leading `_` and no numeric prefix.

## Limits

The fixer changes names and matching local links. It does not decide order, merge leaves, or determine whether two pages are duplicates. Do not use it as a substitute for the semantic audit.
