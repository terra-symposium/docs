---
name: docs-content-synthesise
description: Synthesise Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Synthesise Docs content

**Purpose**

Merge selected points from several sources into a reader-led hierarchy without losing distinct information. Reconsider tree and leaf boundaries as part of the synthesis.

**Use when**

- Several leaves contribute to one reader outcome.
- The result needs a new order, rather than a list of summaries.

**Method**

Group source points by reader outcome and dependency. Assign each point to its canonical page and keep a trace to its source.

**Return**

A synthesis that preserves the selected source points and states any coverage gap.

**Example**

:::example[Synthesise source leaves]

Task: Synthesise selected first-page points. Sources: Get started; Tree; Leaf. Keep: Root leaf, numbered order, reader and outcome. Return: A two-sentence synthesis and source coverage.

:::

|||[Response]

**Result:** The three sources support a short home-page plan. Keep `docs/index.md`, numbered paths, and a clear reader outcome.

| 📚 Source point   | Where it appears | Status |
| ----------------- | ---------------- | ------ |
| 🏠 Home page      | Root leaf        | Kept   |
| 🔢 Numbered paths | Tree hierarchy   | Kept   |
| 🎯 Reader outcome | Page opening     | Kept   |

Together, these rows retain the three requested outcomes.

|||

:::
