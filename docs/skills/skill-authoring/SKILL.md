---
name: skill-authoring
description: Create, revise, and audit Docs-authored agent skills.
metadata:
  related-files:
    - docs/skills/skill-authoring/assets/SKILL.template.md
    - docs/development/skills/index.md
    - site/src/lib/catalog.ts
    - docs/1-authoring/authoring-schema.md
    - config/package.json
skill: true
---

# Skill authoring

Use this skill to create or change a reusable Docs-authored agent workflow. In this repository, canonical skill pages live under `docs/skills/`; the The Docs site renders them as regular Docs routes; the separate Terra-wide skill inventory is maintained in Standards.

## Workflow

1. Identify a repeatable task, its trigger, and its scope. Use a unique, short, task-oriented name; distinguish a skill from reference documentation or a prompt persona.
2. Read the current source, tests, configuration, and documentation that establish the workflow. Start from the [skill template](assets/SKILL.template.md). In frontmatter, include `name`, `description`, and `metadata.related-files`; list existing repository-relative files that support the skill. Use `[]` only when no repository files establish its behavior. Do not list directories, generated output, or files from another repository.
3. Write the task sequence, decisions, verification, and external-action boundaries in plain Markdown. Put longer reference material beside the skill and use relative links that resolve from the skill directory.
4. Use Docs-supported MDX for rich sections. For tabs, use the `||| [Name]` syntax; do not write custom JSX components such as `<Tabs>` in source skill pages. Keep the raw Markdown understandable to an agent.
5. Check every command, option, example, supported feature, and default against current source. If the source and skill disagree, correct the skill or its owner rather than relying on a prior catalog entry.

## Verification

For each changed skill, run a fresh read-only audit with no inherited conversation history. Give the auditor the candidate skill, a realistic task, and the minimum source artifacts needed to check its claims. Ask what it could complete, what context was missing, and which claims were wrong. Do not let the auditor write files or change external state; repeat the audit after fixing material gaps.

Run `pnpm run docs:build` after skill edits and confirm the updated page builds as a Docs route. Inspect the relevant route and run `git diff --check`.

The cross-repository skill catalog is maintained by Standards. When it must be refreshed, inspect its current repository write scope first and run `pnpm run skills:catalog` from Standards. That command updates the central inventory and Standards-local list; it does not rewrite every repository-local `.agents/README.md` by default.

## References

- [Skill template](assets/SKILL.template.md)
- [Docs skills inventory](../../development/skills/index.md)
- [Documentation authoring schema](../../1-authoring/authoring-schema.md)
