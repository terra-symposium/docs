---
name: docs-content-polish
description: Polish Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Polish Docs content

**Purpose**

Improve wording and flow while keeping the source's facts, links, examples, and caveats. Reorder or regroup sections when the inherited hierarchy obscures the reader's task.

**Use when**

- The content is correct but difficult to read.
- The reader needs a clearer opening or sequence.

**Method**

For branch or tree work, first map the full scope and move each instruction to the leaf that owns its reader task. Then regroup the hierarchy and revise wording. Preserve every source point and update page and attachment links after path changes. A leaf-only wording pass does not polish its branch.

**Return**

Revised content that preserves facts, links, examples, and caveats, with remaining gaps or conflicts named.

**Example**

:::example[Polish a source paragraph]

|||[Prompt]

Task: Polish the opening paragraph of Leaf §Audience. Reader: A first-time Docs author. Keep: Reader identity, prior knowledge, reason for arriving, and next outcome. Change wording only.

|||

|||[Response]

**Result:** Lead with the reader and the next outcome. Keep the opening under Audience; no split is needed.

| 🔄 Source point    | Revised placement | Status |
| ------------------ | ----------------- | ------ |
| 👤 Reader identity | Opening sentence  | Kept   |
| 🧠 Prior knowledge | Opening sentence  | Kept   |
| 🎯 Next outcome    | Opening sentence  | Kept   |

The revision changes the opening while preserving its reader goal.

|||

:::
