---
name: docs-content-compare
description: Compare Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks.mdx
---

# Compare Docs content

**Purpose**

Match claims from two or more sources so the reader sees shared, unique, absent, and conflicting information. Compare their conceptual groupings too; different source boundaries may describe one task.

**Use when**

- A decision depends on what each source supports.
- Missing information matters as much as overlap.

**Method**

Compare each source's evidence and scope. Preserve conflicts and unknowns instead of resolving them by guesswork.

**Return**

The shared, unique, absent, and conflicting claims, with their sources and unknowns.

**Example**

:::example[Compare leaf workflows]

|||[Prompt]

Task: Compare Tree and Host integration. Question: Who supplies a leaf's route and content locally and in a hosted workspace? Report differences and unknowns.

|||

|||[Response]

**Result:** Both workflows produce a leaf route. Local Docs reads Markdown from the tree; a hosted workspace reads content through its adapter. Draft visibility depends on host policy and needs checking.

| 🧩 Claim            | 📘 Tree       | 📗 Host integration | Relation         |
| ------------------- | ------------- | ------------------- | ---------------- |
| 📄 Leaf content     | Markdown file | Adapter operation   | Different source |
| 🔗 Leaf route       | Tree path     | Host pathname       | Same outcome     |
| 🔐 Draft visibility | Not specified | Not specified       | Unknown          |

The route is common; content and draft visibility depend on the workflow.

|||

:::
