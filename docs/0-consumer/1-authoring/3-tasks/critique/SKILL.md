---
name: docs-content-critique
description: Critique Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Critique Docs content

**Purpose**

Review whether a leaf or tree teaches its reader, covers its sources, follows a clear hierarchy, and renders correctly. Critique is read-only. Inspect the complete requested scope and relevant guidance before drawing conclusions. If a source, route, or state cannot be inspected, report that limit; unchecked work cannot pass.

## Modes

- **Critique mode** is the default when the user asks for a review, audit, or critique. Follow the full critique method and return findings as specified below.
- **Plan mode** applies when the user asks for a proposed tree, reorganization, or content structure. Inspect every in-scope leaf and relevant guidance, then propose the destination branches, leaf filenames, and headings. Plan mode is read-only; do not move or edit content.
- Respect the user's scope. Do not include excluded branches in the proposed tree or change them as part of a plan.

**Source and block requirements**

| Area | Critique fails when… | Required evidence or repair |
| --- | --- | --- |
| Source format | An authored, reader-facing Docs leaf in scope is `.md`, including an `index.md` or reference page. | Report each `.md` as a critique failure and convert it to `.mdx` while preserving route, frontmatter, attachments, and quiz data. Exempt machine-consumed files such as `_SKILL.md` when tooling requires Markdown. |
| Prose and lists | A paragraph exceeds 400 characters, or an authored content-list item exceeds 75 visible characters. | Count rendered text for every ordered, unordered, and nested item; exclude generated navigation. Report the exact current item and count. Split ideas or recast them in prose, a comparison table, Tabs, Nodes, a callout, code/example, image, or accordion when that form fits. |
| Block breadth | A leaf with at least three substantive H2 sections uses fewer than four source-appropriate content-block types beyond headings and prose. | Map relationships before choosing blocks: independent decision axes to a shared-field comparison table; flows and dependencies to Nodes; complete parallel options to Tabs; parallel facts or actions to short lists; optional peers to accordions. Scan specifically for comparison and process content. Never add a block solely to meet the count; explain why a form does not fit the source. |
| Block syntax | A rendered tab group is made from custom JSX such as `<DocsTab>` or does not switch between its options. | Author tabs with the documented triple-pipe syntax only. Inspect the source and rendered page, and activate each tab. Use custom component tags only for blocks whose documented syntax requires them, such as a registered Nodes diagram. |
| Metadata | The title is generic when the reader's task can be named, or the description says only “Guide to X,” “Overview,” or “Learn about X.” | Require a description of at most 85 characters that names the concrete outcome or decision. Verify it against the rendered page and its scope. |

Introduce and interpret each substantive block nearby. Do not add blocks to meet a count when the source does not support them.

**Use when**

- A page may be inaccurate, unclear, repetitive, or poorly grouped.
- Evidence-backed findings are needed before editing.

**Method**

For a branch or tree, inspect every descendant page and relevant attachment. Trace each useful source point, explanation, procedure, example, condition, expected result, and caveat to the page where it is taught. Treat omitted attachment content, links used instead of teaching, and summaries that replace required steps as coverage failures. A search is a discovery aid, not proof of coverage; read each in-scope source and leaf. Keep source maps and gaps in the work record, not in published pages.

Use current working-tree sources and the page built from them. Match the rendered page title and a phrase from the current source before reviewing; do not rely on an earlier build, screenshot, summary, or review. Recheck each cited finding against the exact current source and rendered content. For learning content, read the rendered page as a beginner. Check that concepts, terms, symbols, prerequisites, causes, and boundary cases are explained before use. Test a new problem that combines the taught ideas. A task prompt or an attachment link does not count as teaching.

Read from top to bottom. Check that each sentence answers the reader's next question and belongs under its heading. Confirm the title names a task, the description promises its outcome, and the page stays within scope.

Flag a body heading or opening sentence that repeats the frontmatter title, an introduction that paraphrases the description, and headings or prose that repeat a table's content. Prefer the fewest words that retain the meaning; remove redundant sections rather than renaming them.

Audit heading hierarchy leaf by leaf: use H2 for peer topics and H3 only for a genuine part of its parent. Check for missing, duplicated, stranded, or over-nested sections against the intended outline and rendered table of contents. Verify that every internal page link and heading fragment opens its intended destination.

Check concept order, examples, and headings in parent context. Find duplicate or missing explanations, unexplained terms, prose walls, weak block variety, and vague metadata. Each leaf must earn its place with a reader outcome.

Inspect every existing tab group, then scan the scope for other methods, algorithms, versions, or configurations that answer the same question. Use the documented `|||[Label]` Markdown syntax for complete parallel options; keep shared facts and sequential follow-on concepts outside. Reject custom JSX tab tags, summary-only tabs, whole-leaf tabs, and tabs that split an option's lesson. Use accordions only for optional, self-contained peers of the same kind; keep essential teaching in the normal reading path.

Match blocks to the relationship: real lists for parallel facts or steps, Nodes for flow, dependencies, hand-offs, or state, tables for shared comparison fields, and images only when their visual details teach. Check that diagrams supplement the prose, Nodes data parses and renders as a diagram, code and examples stay focused, and callouts do not dominate the page. For learning pages, omit practice questions by default; when the reader goal requires a quiz, keep its authored bank in sibling `quiz.json` with `title`, `prompt`, and `answer` Markdown strings. Check that the static page validates and presents the bank in its Quiz dialog, or that the host supplies the parsed bank as `authoredQuiz`. The separate `<Quiz />` generator requires a configured host generator. Do not scatter questions through the lesson or put them in accordions.

Check rendered blocks and presentation together. Verify image crops, specific alt text, hidden captions, links, attachments, and every tab or accordion in its open state. Confirm tab labels fit and remain understandable at a narrow width. Inspect the full page at 1280 × 800 and a narrow width. Report page length only when the default view exceeds 9,600 px. For table examples containing literal pipes, check that the pipes do not split the table.

Use a fresh reviewer with no conversation history for an independent learning-tree critique when available. Give them the complete scope, readable sources, rendered pages, and applicable authoring rules without priming them with suspected defects or prior findings. Ask them to explain the concepts and solve a difficult unfamiliar problem using only the pages. If no independent reviewer is available, disclose that and perform a cold read yourself.

**Return**

In **Critique mode**, return only direct, unstructured prose: no headings, bullets, numbered findings, tables, templates, checklists, rubrics, or JSON. Tell reviewers: “Return only your own direct, unstructured prose. Do not use headings, bullets, numbered findings, tables, templates, checklists, rubrics, or JSON.” Do not include a response format or prior findings in their assignment; reject any structured response in full and request a fresh review. Describe what the reader learns, where understanding breaks, and how to repair each material issue, with source and rendered evidence. Do not score unless asked or invent findings. If no actionable issues remain, say so and name the inspected scope. After repairs, repeat with a fresh reader until no actionable issue remains. Do not run tests or Hygiene suites during critique.

In **Plan mode**, return only a file tree. Show each proposed branch and leaf filename, then indent the proposed H2/H3 headings beneath the leaf. Include only the user-approved scope and represent all in-scope content after it is rearranged. Do not add a preamble, findings, rationale, tables, status notes, checklists, or text after the tree.
