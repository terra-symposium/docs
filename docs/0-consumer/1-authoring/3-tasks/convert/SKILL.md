---
name: docs-content-convert
description: Convert Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Convert Docs content

**Purpose**

Restructure one source for a new reader while preserving every point in scope. One source can become several leaves when its concepts serve different tasks.

**Use when**

- A source needs a different hierarchy or format.
- Its content stays, but its reading order changes.

**Method**

Reorder by the reader's task and split content only when concepts serve distinct outcomes.

**Return**

A converted excerpt or page with every in-scope point retained; name unresolved placement or coverage.

**Example**

:::example[Convert a bounded excerpt]

|||[Prompt]

Task: Convert a short excerpt from Get started. Scope: §1 Prepare and §5 Preview. Keep: Node.js and pnpm minimums; preview command and address. Reader: A new maintainer. Do not imply a full-page conversion.

|||

|||[Response]

**Result:** The bounded excerpt keeps both version minimums, the preview command, and its printed address. Its final route still needs choosing.

| 📚 Source point      | Where it appears | Status  |
| -------------------- | ---------------- | ------- |
| 🧰 Runtime minimums  | Prepare excerpt  | Kept    |
| 👀 Preview command   | Preview excerpt  | Kept    |
| ❓ Destination route | Publication plan | Unknown |

The excerpt is covered; choose its destination route before publishing.

|||

:::
