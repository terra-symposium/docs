---
title: Skills inventory
description: How Docs sites render repository skill files.
---

# Skills inventory

Docs sites load Markdown and MDX files from `docs/` as regular pages. A file named `SKILL.md` uses its containing directory as its route, so `docs/skills/example/SKILL.md` renders at `/skills/example/`. The site reads the page's frontmatter and Markdown alongside other Docs pages; it does not generate a separate `skills.generated.json` cache.

This Docs package does not currently export a `SkillsExplorer` component. For the cross-repository Terra skill inventory, use the catalog maintained in [Standards](https://github.com/Terra-Symposium/standards/blob/development/docs/contributing/4-skills/catalog.mdx).

Run `pnpm run docs:build` after changing skill pages to verify that they compile as Docs routes.
