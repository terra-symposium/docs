---
name: docs-content-trim
description: Trim Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Trim Docs content

**Purpose**

Make a page compact by remapping its concepts and dependencies, then revising sections as a whole. Keep every distinct source point. Shortening sentences one by one can harm legibility.

**Use when**

- Repeated explanations make the page longer than its reader path requires.
- Sections overlap or an inherited outline scatters one idea.

**Method**

At branch or tree scope, map every leaf and attachment to the reader's journey:

1. Read every sister leaf or tree descendant in scope.
2. Compare their reader tasks and repeated explanations.
3. Assign each distinct point to its canonical leaf.
4. Rebuild the outline around reader tasks.
5. Record each point against the complete source inventory.

Keep setup steps in the setup leaf, not a subject-information leaf. Update links after path changes. A leaf-only review does not complete a branch or tree trim.

Merge repeated ideas, move details to their owner, remove filler and examples with no unique meaning, and reconsider leaf boundaries. Compare repeated explanations and procedures; choose one canonical home and link from other leaves. Keep workflow-specific material and unique examples. Check that the owning page still lets readers complete the task. Do not claim a tree-wide review after reading only headings or search snippets.

Before returning a trim, check metadata and filenames across the tree:

| 🔎 Field           | Rule                          | Scope                              |
| ------------------ | ----------------------------- | ---------------------------------- |
| 🏷️ Title           | At most 48 characters         | Every leaf                         |
| 📝 Description     | Unique; at most 85 characters | Every leaf                         |
| 📋 List item       | At most 75 visible characters | Every item, including nested items |
| 🔢 Navigation name | Numbered prefix               | Every tree, branch, and leaf       |
| 📎 Attachment      | `_` prefix, no number         | Every attachment                   |

Also remove body titles that repeat frontmatter, introductions that restate descriptions, and headings or prose that duplicate a table. Keep the shortest wording that preserves the reader's meaning.

Record the inventory and counts. Any violation leaves the trim incomplete.

Use one action for each reported candidate:

- **✂️ Cut:** remove redundant material with no unique meaning.
- **🪚 Trim:** remove surplus wording.
- **🔀 Merge:** combine repeated ideas or sections.
- **🔒 Preserve:** keep unique meaning.

Name where each source point survives. If asked to edit, apply the recommendations and link the revised leaf.

A short link cannot replace required task instructions. Keep unique meaning in reader-facing leaves. Compare each attachment with its destination leaves before cutting or merging. Move unique points to their canonical leaf. Use accordions to reveal complete optional procedures, never to abbreviate them.

**Return**

A compact page or hierarchy with every distinct source point assigned to its canonical leaf, plus the inventory and any unresolved gaps.

**Example**

:::example[Trim repeated guidance across a tree]

|||[Prompt]

Task: Trim the Tasks leaf after reading every leaf in Consumer. Compare Tasks with Leaf, Tree, Blocks, Get started, and nested block guides. Keep every distinct task check and workflow-specific requirement. Flag repeated hierarchy and block-selection guidance; retain one owner per rule. Return recommendations only; do not edit sibling leaves.

|||

|||[Response]

**Result:** Leaf owns reader and outcome guidance; Blocks owns block selection. Keep source conflicts and Local/Hosted workflow differences where they affect the task.

| 🧩 Finding   | 🔎 Evidence         | ✂️ Action | 🔒 Keep                  |
| ------------ | ------------------- | --------- | ------------------------ |
| 🧭 Hierarchy | Tasks, Leaf, Tree   | Merge     | One hierarchy owner      |
| 🧱 Blocks    | Tasks, Leaf, Blocks | Merge     | One block reference      |
| 📚 Sources   | Tasks and Leaf      | Trim      | Conflicts and gaps       |
| 🔐 Workflows | Tasks, Tree, Host   | Link      | Local/Hosted differences |

The revised guide keeps workflow differences and gives each shared rule one owner.

|||

:::
