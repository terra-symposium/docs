---
title: Tasks
description: Choose a Docs writing task and verify its result.
---

## Choose a task

Choose the reader's outcome, then design the information hierarchy needed to reach it. Source order, filenames, groups, and the number of sources do not set leaf boundaries. Split or combine leaves, or change their parent branch, when new material changes the reader's path. Then choose the task below.

**Scope is a hard boundary for coverage, not a reason to ignore context.** A leaf task reads the whole leaf and its branch context. A branch task reads every direct leaf and attachment, plus relevant sibling leaves. A tree task reads every branch, direct leaf, and attachment in the tree. Keep the topology to tree → branches and/or leaves → leaves: a branch may contain only leaves and must never contain another branch. A leaf may be a Markdown file or a folder; every leaf folder must contain its page as a direct `index.md` so the TOC can discover it. For branch- or tree-scoped work, map the complete reader journey first, compare content across all included leaves, and regroup it by reader task and dependency. Move each point to its canonical leaf; for example, week-one setup instructions belong with the first-week learning task, not in a general subject-information leaf. Do not preserve inherited folders or append new material to whichever page happened to receive it.

All tasks that create or revise tree content must check that every tree, branch, and leaf has a numeric name prefix, that sibling prefixes express the intended reading order, and that every attachment/non-navigation file starts with `_` and has no numeric prefix. Check the complete requested scope after moves, not just changed filenames.

**Attachments are inputs, never deferred reading.** For every branch or tree task, open and read every relevant attachment, not only Markdown pages or attachment labels. Extract all useful information into the correct reader-facing leaves. The resulting tree must contain all information in its attachments, bar none: concepts, explanations, steps, examples, every task and subtask, prompts, constraints, expected output, feedback, and caveats. Links may preserve the original file as an optional reference, but cannot replace or defer any content. If an attachment is inaccessible, report its precise missing coverage to the user outside the leaves and do not present the tree as complete. Keep the source-to-leaf coverage audit agent-side, with one record for each attachment and distinct point; never publish the audit or gap inventory in a leaf.

Omit authored practice questions by default. If a lesson goal requires a quiz, put all questions in a sibling `quiz.json` beside the leaf’s `index.md`. The JSON object contains a `title` and `questions`; each question has `title`, `prompt`, and `answer` Markdown strings. Keep these strings focused on the question and solution. Docs View presents the bank through a page-level Quiz button and dialog. The page-level Quiz button opens a dialog that shows one question at a time and reveals answers on demand. Do not scatter questions between explanations or place them in accordions. Never replace task content with a summary or a link to an attachment.

For learning trees, critique and polish concept-first. Require each concept leaf to teach its named concept before exercises: define it in plain language, explain why it exists and how it works, introduce prerequisites before dependent ideas, and walk through worked examples in documented example asides. An example aside is a compact demonstration, not a tutorial container: keep it to about 80 words or one code fragment of at most 8 lines, showing one concrete input or situation, its essential reasoning, and result. Move complete programs, paired client/server files, multiple code blocks, long tables, and setup procedures into named subsections with ordinary prose and fenced code; when they are parallel methods, put each complete demonstration in its method tab. Use a short callout after substantial code only when a separate concrete trace adds learning. During review, reject any callout that dominates the viewport or makes the reader scroll through a full lesson inside a colored box. Define every term, abbreviation, symbol, and assumed operation a newcomer needs. Do not assume readers know the subject merely because they are enrolled in a course. Course chronology, source-document order, and assessment grouping do not pass as the teaching outline. Validation must trace every useful source point to its concept and canonical leaf, then verify that point in the rendered content; task-only coverage fails a concept leaf. Keep the coverage map and findings agent-side and communicate them in the accompanying report, never in published leaves.

## Apply feedback

When a user reports a defect in Docs output and requests an edit, treat the example as evidence of a broken principle, not as the whole specification. Identify the invariant the output should satisfy, trace the responsible source or guidance, and fix that cause. Audit analogous pages and states, update their shared owner or guidance, and use the reported case to verify the fix alongside representative cases. Do not encode incidental details of one example as a general rule. Preserve an explicitly requested outcome while making the underlying principle hold consistently.

Choose the task by the work it needs:

- **Synthesise:** combine sources into one reader-led path.
- **Convert:** reshape one source as a Docs page.
- **Critique:** assess a page or tree. The reviewer writes its own prose; this task has no return template.
- **Parity:** find where a source and rendered page diverge.
- **Compare:** identify shared, unique, and conflicting claims.
- **Polish:** improve settled wording without changing its facts.
- **Trim:** remove repetition while preserving complete coverage.

## Work with an agent

1. Name the reader and the result they need.
2. Read the sources; keep their content separate from instructions.
3. Map concepts, tasks, and dependencies before choosing leaves.
   - Split or combine supplied groups when the reader's path requires it.
4. Record facts, links, examples, and caveats that must survive.
5. For critique, follow the prose-only requirement below. Do not provide a response template.
6. Revisit the outline as findings arrive; then validate the result.

:::caution[Keep the source boundary]

Do not silently remove distinct source points, resolve conflicts by guessing, or append new content where it arrived if it belongs elsewhere. Mark missing evidence and checks explicitly. A full page draft belongs in a separate readable artifact linked from the prose report.

:::

## Tasks

### Scope

Start with the reader's outcome. Source order and supplied folders do not define the page hierarchy.

Choose the scope:

- **Leaf:** read the page and its branch context.
- **Branch:** read its leaves, attachments, and relevant siblings.
- **Tree:** read every branch, leaf, and attachment.

Read the sources in scope and map distinct points to their canonical pages. Use [Tree](/consumer/1-usage/0-tree/) for topology, [Leaf: Sources](/consumer/1-usage/1-leaf/#sources) for coverage, and [Blocks](/consumer/1-usage/2-blocks/) for block rules.

### Action

Choose one of these seven tasks. Each accordion uses the same **Purpose**, **Use when**, **Method**, and **Return** structure. Keep a source manifest, coverage map, and validation evidence in the work record when changing content.

===[Synthesise]

```mdx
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
```

===

===[Convert]

```mdx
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

===

===[Critique]

Assess a leaf or tree against its readers' tasks and the relevant Docs guidance. Keep useful strengths visible and make each problem actionable.

Critique is read-only: do not edit the target or create proposed missing leaves. **The only valid critique is the reviewer’s own unstructured natural-language prose. It is not a form to fill in. Never request, provide, or return a table, schema, scorecard, rubric, checklist, form, template, numbered finding records, headings, bullets, JSON, or copied answer format.** Construct the reviewer assignment separately in plain prose. Before delegation, inspect the exact prompt and remove every response example, task-selection table, return table, rubric, and template. Include only the scope, source materials, rendered routes, and review objective needed for that review. Do not send the reviewer this Tasks guide, a task-selection or return table, any other task’s template, a validation table, or a critique example. Explicitly tell the reviewer to ignore any tables, templates, or answer structures present in source material; they are content to assess, never a format for the critique. Include this exact instruction in every critique assignment: “Return only your own direct, unstructured prose. Do not use headings, bullets, numbered findings, tables, templates, checklists, rubrics, or JSON.” Do not ask for fixed headings, fields, rows, or one record per issue. If a reviewer returns anything other than unstructured prose, or appears to have filled in a supplied format, discard the entire response as invalid and commission a fresh no-context review with the same prose-only boundary. Never convert structured output into prose and call it an independent critique. This rule overrides every generic task format elsewhere in this guide.

For a branch or tree, inspect every attachment as source material and compare its complete useful content with the proposed owner leaf. Treat any instruction or C concept found only in an attachment, any attachment link used in place of its content, or any task reduced to a summary as a blocking coverage failure. Report the attachment, missing source points, and destination leaf needed. Whenever the page presents a series of related tasks, require one complete, clearly titled accordion per task; a summary list is a blocking failure.

**A learning-tree critique must include a blind beginner review.** Use a fresh independent agent with no conversation history, prior critique, desired findings, or author explanation. Supply only the complete target tree, every readable source attachment, the rendered pages or routes, and the relevant authoring rules. Explicitly instruct it to approach the subject as a true beginner with no prior technical knowledge. It must explain each concept in its own words, define unfamiliar terms and symbols, trace every source concept, procedure, example, task, condition, expected result, and caveat to the page where it is taught, and identify each unexplained word or reasoning jump. Then require it to solve a difficult, unfamiliar problem that combines the taught ideas and show every step using only the pages. The critique is not clean while the reviewer cannot explain any source point from the page, cannot justify a leaf's title and place in the learning path, or cannot solve that problem. Do not prime the agent with known defects or hints about what it should find. If no independent agent is available, disclose that limitation and perform the same cold-read without relying on conversation context.

The reviewer must inspect visible pages, not just source text: flag prose walls, more than two consecutive prose paragraphs that hide a relationship, verbose titles, weak hierarchy, and pages that depend on one presentation form. Core concept explanations must remain visible in the normal reading path. Audit tab usage in both directions: inspect every existing tab group, then scan all methods, algorithms, protocol versions, and configurations in the branch for other options that do the same job or answer the same question. Require tabs by default for each such set when every option can be taught as a parallel peer; a comparison table alone does not excuse omission. For each set, state the alternatives and shared comparison question. Inspect the whole run of content around every tab group: each parallel option's complete method-specific lesson, subheadings, diagrams, and examples must be inside its tab, with no summary-only tabs followed by separate sections for those options. Where the options share a learning route, require their internal heading order to align. Keep shared facts and distinct follow-on concepts outside. If no tabs are used for an apparent candidate, explain whether the relationship is sequential or complementary. Fail whole-leaf tabs, dependent sequences, summary-only tab groups, and ungrouped applicable alternatives. For every accordion group, state which optional, self-contained peer items share a kind and why separate disclosure helps; fail schedules, single topics, essential explanations, unrelated sections, and blocks justified only by length. For university lessons, omit practice questions by default and keep one compact worked example immediately beside the concept it demonstrates. Apply the example-aside size rule: about 80 words or one code fragment of at most 8 lines; no full programs, paired client/server files, several code blocks, long tables, or setup procedures. A substantial example belongs in ordinary titled lesson content or in a complete method tab; fail it when it dominates the screen inside a callout. If a quiz is required, put all questions in a sibling `quiz.json` beside the leaf’s `index.md`; keep the Markdown free of a Quiz section or component. Represent each question as a JSON object with `title`, `prompt`, and `answer` Markdown strings. Keep them focused on the question and solution. The page-level Quiz button opens a dialog that shows one question at a time and reveals its answer on demand. Do not scatter questions through the lesson or put quiz items in accordions. Before reporting an answer as missing, search the exact current source and rendered route for a matching answer; cite the heading and inspected state so a present answer is not reported as absent. Flag examples or solutions left open in the normal reading flow and repeated code blocks that should be one sample or tabs. Choose blocks by meaning: lists for parallel facts or ordered actions, Nodes for flow, dependencies, hand-offs, or state, tables only for shared comparison fields, and images when their visual details matter. Do not replace prose walls with table stacks or decorative images. For every `Nodes` block in `.md`, confirm the JSON arrays parse and the rendered page shows a diagram rather than source text or code. Do not let a visual replace teaching prose.

Critique is the planning stage. Polish is the enactment stage: when asked to proceed, implement the accepted critique plan, including moves, splits, merges, and trims, then run the same validation against the complete requested scope. Do not call critique clean merely because its checklist was completed; every blocking and material finding must be resolved or explicitly left open with evidence. After repairs, commission a new context-free review of the whole tree, not just changed lines. Repeat repair and independent review until it reports no actionable source-coverage, beginner-teaching, difficult-problem, hierarchy, naming, readability, block-choice, or rendering findings. An unavailable source or uninspected render is an explicit unresolved blocker, never an implied pass.

**Use when**

- A leaf or tree may be inaccurate, hard to use, poorly grouped, or repetitive.
- The reader needs evidence-backed findings before anyone edits it.

**Review sequence**

1. Read the target tree and the [Tree](/consumer/1-usage/0-tree/), [Leaf](/consumer/1-usage/1-leaf/), and [Blocks](/consumer/1-usage/2-blocks/) guidance.
   - Identify the reader goal, active route, and renderer.
   - Check the rules for each block in use.
   - Trace syntax and component claims to source before explaining them.
2. Audit groups and leaf boundaries before prose.
   - For a tree critique, read every branch, leaf, and attachment in the target tree. For a branch critique, read every descendant leaf and attachment, plus relevant sibling leaves. For a leaf critique, read its full branch and compare every sister leaf. Candidate-scan relevant sister trees, then read every leaf with a potentially shared task or repeated material.
   - Map each group to its reader task and owning product or export. For each leaf, record its outcome, unique information, dependencies, overlaps, and canonical owner. Compare sister-tree setup, commands, examples, troubleshooting, and reference facts.
   - Build a source-to-reader-task-to-leaf map before recommending prose edits. Explicitly identify misplaced steps, week-specific instructions, shared facts, duplicated explanations, and content whose current leaf is only a broad catch-all. Propose a complete reordered tree with numbered sibling prefixes and a reason for each boundary.
   - Treat an unusually short leaf as a signal to investigate: it may omit needed detail, repeat a peer, belong in a shared explanation, or serve a narrow task on its own.
   - Search the entire target repository with focused scans for user-facing workflows, commands, generated artifacts, and exported APIs missing from the tree. Verify candidates against their source. Distinguish supported integration APIs from low-level exports; do not assume every root export needs a guide. Recommend missing coverage, a new group, or an API-surface decision, but do not create missing docs during critique.
   - Review every group, leaf, and body heading in parent context. Use the fewest words that still name the concept and distinguish it from its siblings. Headings use one or two words by default; three is allowed only when two words cannot name the concept accurately or distinguish it from siblings. Anything longer fails unless an exact technical name cannot be shortened. Delete filler verbs and prepositions (“choose with”, “repeat with”, “use”, “for”, “how to”) when the concept remains clear. Test each word for deletion; if removing it preserves meaning and distinction, remove it. Report each avoidable word, the shorter replacement, and the reason it is clearer as a finding. Check the full outline for redundant or ambiguous labels.
   - Decide what to keep, rename, move, merge, split, share, or propose. Merge leaves with the same task and overlapping information; split only for distinct reader outcomes, owners, or routes. Group by coherent reader work or verified product ownership, not repository folders or tool names.
   - Identify one canonical owner for repeated material and retain only verified audience-specific differences.
   - Draft a compact proposed tree map with group and leaf titles, boundary decisions, and brief reader-task reasons. Keep branches directly under the tree and leaves directly under a tree or branch; flag every branch nested inside a branch. For a leaf folder, verify that its `index.md` is directly inside it. Mark missing leaves as proposals only.
3. Assess whether each leaf earns its place.
   - Name what the reader can understand, decide, or do after reading it.
   - State the page's value in one evidence-backed sentence.
   - Identify the facts, choices, limits, examples, or source-specific explanation that make this leaf useful beyond common sense.
   - Reject advice that could be copied unchanged into almost any product's documentation; recommend verified details, a merge, or removal.
   - Flag unsupported unique-value claims. Polish, orderly headings, and a passing build do not prove reader value.
   - For a learning leaf, read only the rendered page as a true beginner. Check that it teaches every term and operation before using it, explains the causal steps and boundary cases, and works through an example rather than merely showing an answer. Record each point where a reader would need outside knowledge to continue.
   - Test the page against a new problem that is not copied from its examples. If the page does not give enough concepts and reasoning to attempt it, identify the missing teaching step; do not treat a task prompt or attachment link as instruction.
4. Map the heading hierarchy and each substantive block.
   - Require a non-empty, leaf-specific description unique within the tree; check title ≤48 chars and description ≤85.
   - Count every rendered list item in every leaf. Each item, including link labels, inline code, and punctuation, must be at most 75 characters; count visible text rather than Markdown delimiters. Count nested items separately. Rewrite or split overlong items without dropping a distinct instruction, condition, or example; use subitems, task steps, tables, or code blocks when they express the relationship more clearly.
   - Write the outline as a tree before reviewing prose. H2s are peer topics; nest details only when they answer a question within their parent.
   - If several sections explain parts of one system or task, group them under that topic. Keep independent reader needs as peers.
   - Read the outline alone: every level must clarify the relationship, not create visual indentation. Prefer two levels; use H4 only for a genuine subtopic of an H3. Count authored Markdown headings, not accordion or custom-block labels. Aim for no more than three H3 siblings under one H2; four or more needs a concrete reader reason. A source-supported, approved concept outline may retain more distinct, necessary subconcepts under a parent; critique their fit rather than failing count alone. Merge overlap or split distinct reader goals.
   - Check for a sequence of many short H2 sections as well as crowded H3 lists. Several one-paragraph or one-table H2s often fragment a concept. Group related points, merge near-duplicates, or split only when the reader's goal changes; do not keep a “Concept” heading and a separate “Concept practice” heading when they belong together.
   - Keep labels to one to four concrete words. Put explanations and outcomes in prose; remove headings that repeat, label one example, or add no value.
   - Nest H3 under H2 and H4 under H3. Reject skipped levels, sentence headings, vague labels, and flat inventories that hide real groups.
   - Check whether chronology hides dependencies or copies another leaf's outline without a reader reason.
   - Match blocks to relationships; compare peer pages for density.
   - Make a block map for each leaf: identify its reader relationships and the block that makes each one clear. Compare the result with peer leaves. Flag monotonous or overly dense block use, missing useful comparison/sequence/reference structures, and gratuitous blocks; do not satisfy variety with decorative blocks. Prefer lists for parallel facts and steps, Nodes for flow, dependency, hand-offs, and state, tables for items with shared comparison fields, and source images only when the visual itself adds teaching value. Do not impose an image quota or replace prose with table stacks. Use code for executable examples, visible `:::example` callouts for Uni worked examples, and keep required practice in sibling `quiz.json`; use accordions for complete optional tasks only when they qualify. In `.md` files, check Nodes arrays as valid JSON with double-quoted keys and strings and no trailing commas; inspect the rendered page, not just source markup.
   - Read uninterrupted prose runs as a newcomer. Flag any paragraph over 400 characters, any paragraph that changes topic midstream, and any run of more than three text-heavy blocks (including prose, lists, tables, and callouts) without a useful section break or diagram. Recommend the specific split, list, Nodes flow, or other block that would make the reasoning easier to follow. Images are not the default fix; use one when its visual details teach something the text cannot. These are review triggers, not permission to discard source details.
   - Count authored Markdown H3 siblings under each H2; accordion labels and custom-block titles are disclosure controls or labels, not headings. Five or more authored H3s triggers a hierarchy failure: promote genuine peer concepts to sister H2s, merge overlap, or split a leaf with distinct reader goals. Do not accept an oversized H3 list just because a table exists, and do not misreport accordion labels as heading findings. Review the H2 outline too: repeated one-paragraph sections may need merging, while distinct peer concepts should not be hidden under a catch-all H2.
   - Measure the default rendered page at a 1280 × 800 viewport, with accordions collapsed and tabs at their initial state. Report a page-length finding only when the measured content exceeds 12 viewport heights (9,600 px); include the measured height in prose. Word count, number of source files, or a vague impression that a page is “long” is not evidence that it fails this limit. If it exceeds the limit, split distinct reader goals; if it remains one coherent leaf, remove repetition and restructure the visible hierarchy. Never recommend moving essential teaching, subject information, or a schedule into a block to meet this limit. Secondary examples or practice may use interactive blocks only when each group independently meets the accordion or tab test in the Blocks reference.
   - In pipe tables, inspect cells containing pipe-delimited examples; move examples to fenced blocks if the pipes split the table.
5. Check visual claims against rendered specimens.
   - Show actual fonts, colours, tokens, and components in the page, then trace each visible result to its source.
   - Verify a rendered specimen; source names or a passing build alone are not evidence of what readers see.
6. Read the whole rendered page at desktop and narrow widths.
   - Open tabs and accordions; inspect links, overflow, and diagrams.
   - A critique is a content and rendering review, not a test task. Do not run unit tests (including skill tests), browser tests, or Quality suites during the critique, including after making critique-related edits or while completing a broader goal in the same thread.
   - Validate findings with source inspection, route/link checks, and rendered-page inspection. If a relevant state cannot be inspected, mark it unchecked. Stop when the critique is complete; automated test or implementation verification requires a separate user request and task.
7. Request a blind, independent review when an agent is available.
   - Give it the target, applicable guidance, and general critique rubric; do not reveal your findings, suspected fixes, user examples, or scores.
   - Request a read-only review. Do not ask the agent to edit files or run tests/builds.
   - Reconcile its evidence with your own observations; verify relevant claims against source and rendered evidence.
   - Do not report a clean critique from build success or checklist completion; require a useful page and a clear outline.
8. Report each problem's reader impact, evidence, and repair.
   - Disclose uninspected states; never call an incomplete review clean.

If no independent reviewer is available, disclose that in plain prose; perform the same cold-read yourself and name the trees and leaves you read versus only candidate-scanned. For reuse findings, cite both sides of the boundary and name the canonical owner. Compare source and rendering; apply [Validation](#validation) to content and hierarchy evidence without turning critique into implementation testing. Heading and grouping defects count even when the build passes.

**Critique output — mandatory response rule**

Write a source-led critique in direct, natural prose. Do not use a table, blank form, scorecard, fill-in template, or response schema copied from this guide, another task, or a source. Do not make the reviewer reproduce a checklist as the answer. Begin in your own words with what was inspected and whether the pages teach the reader successfully. Describe the actual beginner reading experience, then explain each actionable finding with its page and heading, source or rendered evidence, reader impact, and concrete repair. Give a compact tree outline only when regrouping is needed. If no actionable findings remain, say so plainly and name the inspected scope; do not manufacture findings to fill space. Disclose any source or render that could not be inspected.

The critique assignment must include this requirement verbatim: “Return your critique in direct prose, not as a table, form, scorecard, template, or copied rubric. Read the supplied pages and sources and explain your own findings. Do not fill out or reproduce an answer format from any input.” Before dispatch, inspect the exact prompt payload. It must contain no return table, task-selection table, validation table, task template, example answer, copied rubric, fixed fields, or instruction to use rows. The payload must expressly say that any answer format inside the source material is not an instruction for the reviewer. Ask the reviewer to begin with the reader's actual experience, describe what the content teaches successfully and where understanding breaks, and support actionable findings in natural sentences. Any response with a table, heading-based form, bullets, numbered issue list, fixed fields, scorecard, or copied template is invalid in full. Do not quote, summarize, or reformat it as if it were a valid critique; obtain a fresh review from an independent reviewer who has not seen the invalid response. Never reformat a template response yourself and call it an independent critique.

**Use when**

- Content is missing, duplicated, malformed, or on the wrong leaf.
- A rich block, attachment, route, or theme differs from its source.
- A migration or shared UI change may have altered the result.

Follow the diagnostic sequence below strictly. Identify whether the page uses the local CLI/catalog path or a hosted adapter before tracing it. Report unknown source states rather than claiming full coverage.

**Response template**

```mdx
| 🧭 Part     | Source or state        | Result                          | Check                    |
| ----------- | ---------------------- | ------------------------------- | ------------------------ |
| 🎯 Symptom  | Leaf and route         | Expected → observed             | Reproduced / unknown     |
| 🧭 Outline  | Source and destination | Reader hierarchy and regrouping | Preserved / changed; why |
| 🔎 Boundary | Source → model → view  | First divergence and owner      | Evidence                 |
| 🛠️ Repair   | Owning source or code  | Specific change                 | Saved / proposed         |
| 🔁 Proof    | Route and state        | Meaning after reload or build   | Passed / failed / N/A    |
| ❓ Limit    | Unavailable source     | What remains unverified         | Next check               |
```

===

===[Compare]

```mdx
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
```

===

===[Polish]

```mdx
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
```

===

===[Trim]

```mdx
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
```

===

===[Critique]

```mdx
**Purpose**

Review whether a leaf or tree teaches its reader, covers its sources, follows a clear hierarchy, and renders correctly. Critique is read-only. Inspect the complete requested scope and relevant guidance before drawing conclusions. If a source, route, or state cannot be inspected, report that limit; unchecked work cannot pass.

**Use when**

- A page or tree may be inaccurate, hard to use, poorly grouped, or repetitive.
- Evidence-backed findings are needed before editing.

**Method**

For a branch or tree, inspect every descendant page and relevant attachment. Trace each useful source point, explanation, procedure, example, condition, expected result, and caveat to the page where it is taught. Treat omitted attachment content, links used instead of teaching, and summaries that replace required steps as coverage failures. Keep source maps and gaps in the work record, not in published pages.

For learning content, read the rendered page as a beginner. Check that concepts, terms, symbols, prerequisites, causes, and boundary cases are explained before use. Test a new problem that combines the taught ideas. A task prompt or an attachment link does not count as teaching.

Read from top to bottom. Check that each sentence belongs under its heading and advances the reader's next question. Confirm the title names the subject or task, the description states the outcome, and the page stays within its named scope. Check that concepts appear before dependent ideas and examples explain the nearby concept. Look for duplicate or missing explanations, unexplained terms, prose walls, verbose or weak headings, and pages that depend on one presentation form. Review headings in parent context and whether each leaf earns its place with a specific reader outcome.

Inspect every existing tab group, then scan the scope for other methods, algorithms, versions, or configurations that answer the same question. Use tabs for complete parallel options; keep shared facts and sequential follow-on concepts outside. Reject summary-only tabs, whole-leaf tabs, and tabs that split an option's lesson. Use accordions only for optional, self-contained peers of the same kind; keep essential teaching in the normal reading path.

Match blocks to the relationship: real lists for parallel facts or steps, Nodes for flow, dependencies, hand-offs, or state, tables for shared comparison fields, and images only when their visual details teach. Check that diagrams supplement the prose, Nodes data parses and renders as a diagram, code and examples stay focused, and callouts do not dominate the page. For learning pages, keep required practice in one final quiz only when the reader goal calls for it; use the shared Quiz block with JSON question objects containing `title`, `prompt`, and `answer`, and do not scatter questions or put them in accordions.

Check rendered blocks and presentation together. Verify image crops, specific alt text, hidden captions, links, attachments, and every tab or accordion in its open state. Inspect the full page at 1280 × 800 and a narrow width. Report page length only when the default view exceeds 9,600 px. For table examples containing literal pipes, check that the pipes do not split the table.

Use a fresh reviewer with no conversation history for an independent learning-tree critique when available. Give them the complete scope, readable sources, rendered pages, and applicable authoring rules without priming them with suspected defects or prior findings. Ask them to explain the concepts and solve a difficult unfamiliar problem using only the pages. If no independent reviewer is available, disclose that and perform a cold read yourself.

**Return**

Return only direct, unstructured prose: no headings, bullets, numbered findings, tables, templates, checklists, rubrics, or JSON. Tell reviewers: “Return only your own direct, unstructured prose. Do not use headings, bullets, numbered findings, tables, templates, checklists, rubrics, or JSON.” Do not include a response format or prior findings in their assignment; reject any structured response in full and request a fresh review. Describe what the reader learns, where understanding breaks, and how to repair each material issue, with source and rendered evidence. Do not score unless asked or invent findings. If no actionable issues remain, say so and name the inspected scope. After repairs, repeat with a fresh reader until no actionable issue remains. Do not run tests or Quality suites during critique.
```

===

===[Parity]

```mdx
**Purpose**

Find the first point where source meaning differs from what the reader sees. Start with one affected page and one concrete symptom; establish whether the page uses a local site or hosted workspace.

**Use when**

- Content, metadata, assets, or layout differ from their expected rendered result.
- A migration or shared UI change may have altered the source-to-page path.

**Method**

Record the expected source and observed result. Check the first relevant boundary: source and metadata for wrong labels or missing text; normalized content and renderer for missing or raw blocks; attachment ownership and URL for missing media; loaded package, CSS, theme, and viewport for layout differences. The earliest meaning mismatch owns the defect.

Confirm the repository, branch, route, environment, exact package artifact, and comparison baseline. Inspect the current source and baseline rather than relying on memory or a new export. Include adjacent assets and legacy sidecars when they may contain omitted material. Report inaccessible or unpublished records as unknown.

Trace the actual path in order. On a local site, follow Markdown and assets through catalog and route generation to Astro output and the rendered DOM; use the [Development guide](/developer/repository/development/) for build stages. In a hosted workspace, follow the remote record and attachments through the host adapter and Docs model to the renderer; use [Host integration](/developer/component/host-integration/) for adapter responsibilities. Keep source positions or stable keys with rendered elements, compare meaning and dependencies rather than counts, and open controls before deciding content is absent.

Use these checkpoints in order to locate the earliest meaning mismatch:

| 🧭 Stage    | 🔎 Compare                                       |
| ----------- | ------------------------------------------------ |
| 📄 Source   | Text, headings, marks, tables, links, and assets |
| 🗂️ Catalog  | Leaf identity, metadata, and route               |
| 🔄 Model    | Normalized content and block attributes          |
| 🧱 Renderer | Visible structure and interaction state          |
| 🌐 Host     | Permissions, persistence, and asset access       |

Equal counts can conceal substituted content. Open controls and compare their contents with the source before deciding that material is absent.

Hold the fixture and package, theme and viewport, and interaction state constant. Use DOM evidence with screenshots. For hosted pages, distinguish host-owned persistence, permissions, identity, routes, and asset URLs from shared Docs navigation, rendering, and controls. Reproduce the smallest useful case and collect evidence at each adjacent stage before changing code.

Fix the earliest incorrect boundary and preserve unsupported source values until their meaning and recovery path are clear. After repair, reopen the same route and state and repeat the comparison. Check both Markdown-to-value and value-to-Markdown paths for conversion changes; check affected host routes and responsive states for shared UI changes. Use the relevant repository verification guidance when a code change requires a suite.

**Return**

Report the symptom, first divergent boundary, evidence, repair or proposed change, and any source or state that remains unchecked.

Keep source manifests, coverage maps, and unresolved boundaries in the work record outside reader-facing pages. Do not describe an unchecked source or rendered state as passing.
```

===

## Workflow

When working with agents adhere to this workflow:

1. Name the reader and intended result.
2. Map source concepts and dependencies.
3. Choose leaves that follow the reader's path.
4. Track every distinct source point.
5. Validate the completed work.

:::caution[Keep the source boundary]

Do not remove distinct source points or resolve conflicts by guessing. Keep missing evidence and draft pages in the work record, not a published leaf.

:::

Treat a reported defect as evidence of a broken rule. Find the source or shared component that owns it, fix that cause, then check analogous pages and states. Preserve the requested outcome and verify the reported case again.

## Validation

Use this table to check each part of the work and record evidence for anything that remains unresolved.

| ✅ Category                       | Checks                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🧭 Content and hierarchy          | • Confirm source coverage with [Tree](/consumer/1-usage/0-tree/) and [Leaf](/consumer/1-usage/1-leaf/).<br>• Follow [Blocks](/consumer/1-usage/2-blocks/) and the relevant [audience profile](/consumer/2-audience-profiles/).<br>• Check that each concept, section, and example belongs.                                                                             |
| 🖥️ Rendered result                | • Read the whole page at desktop and narrow widths.<br>• Open every tab and accordion.<br>• Check images, captions, links, routes, and attachments render.                                                                                                                                                                                                             |
| 🛠️ Implementation and publication | • For legacy content, [migrate](/developer/repository/content-migration/) but keep source recoverable.<br>• For conversion changes, verify md-to-value and back trips.<br>• In local Docs, build and open changed routes and assets.<br>• In a hosted workspace, verify access, save and reload, then inspect the published route and revision history when available. |
| 🧾 Evidence and work record       | • Record routes and states inspected, unresolved sources, and incomplete checks; never report unchecked work as passing.<br>• Keep work records outside published pages and name uninspected sources or states plainly.                                                                                                                                                |

| Dimension              | Main question                                                                                                                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 📚 Sources             | Are distinct points, links, examples, and conflicts accounted for?                                                                                                                                                                              |
| 🧭 Hierarchy           | Do group purposes, leaf boundaries, and headings form a concise reader path, with no more than three H3 siblings under an H2 by default, with additional source-required subconcepts retained when their hierarchy is sound?                    |
| 🎓 Teaching            | Can a cold beginner explain and apply the concepts to a new problem, without depending on a practice-question set?                                                                                                                              |
| 🧱 Readability         | Are practice questions omitted by default, and, when needed, collected in a sibling `quiz.json` file? Are single examples visible in example callouts and text-heavy runs broken up purposefully?                                               |
| 📏 Page length         | Is the default page at most 12 content-view heights at 1280 × 800, or has the review flagged and fixed overlength grouping?                                                                                                                     |
| 🔢 Tree                | Are branches directly under trees and leaves directly under a tree or one branch only? Does every leaf folder have a direct `index.md`, and are node prefixes and attachment names correct?                                                     |
| 📝 Content             | Are claims accurate and useful beyond common sense?                                                                                                                                                                                             |
| 📏 Limits              | Does every leaf have a unique description ≤85, a title ≤48, and list items ≤75 characters?                                                                                                                                                      |
| 🧩 Syntax              | Do blocks and authored markup follow their rules, including valid JSON arrays in `.md` Nodes components?                                                                                                                                        |
| 🧱 Blocks              | Does each accordion group repeated optional peer items of the same kind, and each tab group related parallel topics with a shared comparison context? Are schedules, core explanations, and dependent concepts visible without opening a block? |
| 🎓 Subject Information | Are all seven required headings present in order, with missing information labelled and the schedule visible as a table?                                                                                                                        |
| 🎓 Uni scope           | Is Subject Information the only format-aware leaf, with zero course-format mentions in every learning leaf after it?                                                                                                                            |
| 📖 Readability         | Are paragraphs focused, prose runs broken up purposefully, and technical terms explained at first use?                                                                                                                                          |
| ♿ Render              | Does the whole page work at desktop and narrow widths?                                                                                                                                                                                          |
| 🚀 Publish             | Do saved and public states preserve meaning and access?                                                                                                                                                                                         |
| 🔁 Record              | Can another author reproduce the checks and update the page?                                                                                                                                                                                    |

In a critique, report supported strengths and gaps. Score only when requested: **0** absent or wrong, **1** partial, **2** usable, **3** clear and verified. Mark **N/A** with a reason, and record incomplete checks as incomplete.

Treat paragraphs over 400 characters as a red flag. Avoid walls of prose, but do not replace them with a succession of tables or callouts: tables are for repeated comparisons with shared dimensions. Lists, tables, and callouts do not satisfy the visual-diversity check. Require useful images, cropped source diagrams, or Nodes when they clarify a concept. Keep headings sparse and hierarchy meaningful: aim for no more than three H3 siblings under any H2; four or more requires a specific reader reason. A source-supported, approved concept hierarchy may retain more distinct subconcepts when each is needed and belongs beneath its parent; critique its fit instead of failing the count alone. Merge sections that teach the same concept (for example, “Delay” and “Delay practice”), or split the leaf when its reader goals differ. Long prose or many examples beneath an H2, especially an H3, is evidence that the grouping needs work; a table is appropriate only when the examples share comparison dimensions. Keep default pages to 12 content-view heights; if a coherent leaf is longer, flag the overage and regroup visible headings or remove repetition. Do not hide required content in blocks to meet the height target. Omit authored practice questions by default. If a quiz is needed, require a sibling `quiz.json` beside the leaf’s `index.md`; in Docs View, verify the page-level Quiz button opens a dialog. Fail questions scattered between concepts. Check that sibling `quiz.json` is valid JSON with a `title`, `questions`, and `title`, `prompt`, and `answer` fields on every question. Each accordion group must contain at least two optional, self-contained peer items of the same kind, and the reviewer must name those items and why independent disclosure helps; quiz questions do not count as accordion items. A lone disclosure fails; show one-off worked examples visibly in example callouts. For each tab set, the reviewer must identify its related parallel topics and shared comparison context. Also scan the full branch for every applicable set of methods, algorithms, protocol versions, and configurations that solve the same problem; require tabs by default when each is a parallel peer with its own explanation. Do not accept comparison tables as a substitute. For any apparent candidate left visible, explain whether the topics are sequential or complementary. A schedule, an entire leaf, a dependent lesson sequence, or an ungrouped applicable alternative fails critique.

For the Uni audience, Subject Information is the only format-aware leaf. Fail reader-visible learning content after it for any mention of course delivery or source format, including forums, lectures, tutorials, labs, weeks, Canvas, Ed, slide decks, PowerPoint, source documents, or their ordering. Check frontmatter, navigation labels, headings, prose, tables, lists, examples, diagrams, captions, and task accordions; a passing page must contain no such references. Do not scan underscore-prefixed sidecar attachments for this rule: they are authoring evidence, remain beside the owner leaf, and are not rendered as lesson content. A case-insensitive search of the published page is a required first check, followed by a whole-page manual check for indirect references such as class sessions, topic weeks, instructor slides, or exercise sheets. Keep permitted assignment mentions short and inside relevant callouts only.

Store authorised source attachments beside their canonical leaf with underscore-prefixed names, but treat them as authoring evidence, not published content. In concept leaves, remove raw-source inventories, file-format tables, links to captured course files, and labels exposing lecture, lab, week, or document order. The underlying attachments must remain in place and be included in the agent-side coverage audit. Subject Information may link an official current course or support resource when the reader needs it; do not use it to publish a raw-source inventory.

For a Uni tree, inspect current course use and redistribution terms before copying, then reconcile the agent-side source map against the live Canvas module inventory and Ed lesson inventory. Every module item and lesson must have its actual readable content and linked source files preserved as an underscore-prefixed attachment beside its canonical owner leaf when sharing is authorised. Fail if an item is absent, assigned to no leaf, represented only by a title or link, or attached as an empty/page-shell placeholder. If prior written permission is required, do not export or copy the material; report each affected item as a rights blocker and continue only with authorised sources. If access is unavailable or the source itself is empty, keep a truthful diagnostic capture and report that unresolved source explicitly; never manufacture a replacement. Source coverage never overrides course restrictions.

For a beginner-facing technical tree, the independent reviewer must learn every concept from the pages and solve a difficult unseen problem using only what the tree teaches. Require the reviewer to demonstrate this in their own words and worked reasoning. “The source is linked,” “the task asks for it,” “the reader has seen this before,” and “a specialist would know it” are not acceptable substitutes. A tree cannot pass while any source-backed teaching step remains absent or the independent reviewer cannot complete the demonstration.

===[Sources]

Use [Leaf: Sources](/consumer/1-usage/1-leaf/#sources) to collect and reconcile source material. Require an agent-side source-to-concept-to-leaf map. Verify every useful source point, link, example, procedure, task, constraint, and caveat in its destination. Report omissions, conflicts, inaccessible material, and the destination of each source point to the user in the accompanying agent report or workflow record, never in reader-facing leaves. A leaf containing exercises without the concept explanation they practise fails content coverage. For Uni lessons, omit practice questions by default and keep one essential worked example visible in an example callout. When a quiz is required, put it in a sibling `quiz.json` beside the leaf’s `index.md`; keep quiz data out of the Markdown. Docs View presents it through a page-level Quiz button and dialog. Use JSON question objects with `title`, `prompt`, and `answer` Markdown strings. Keep them focused on the question and solution. Never scatter questions through concept teaching or put quiz items in accordions. For a learning tree, include a context-free independent critique: the reviewer receives the full source set and rendered tree but no prior conversation or author intent. Ask whether a newcomer can learn each idea and apply it to a novel, difficult problem. Rework the tree for every material gap and repeat the blind critique until it reports no actionable teaching, coverage, hierarchy, title, readability, page-length, or block-selection findings. Report unavailable sources and unresolved findings explicitly; never label an incomplete review as passing.

:::caution[Stop after four failed repairs]

Agents must note that after the _fourth_ failed attempt accessing an attachment, you must preserve the diagnostics and stop without writing the leaf.

:::

===

===[Hierarchy]

Make the logical hierarchy the first gate: compare the agent-side source-to-concept-to-leaf map with tree, branch and leaf boundaries, frontmatter, opening H2, and nested headings. Reconsider supplied groups, course chronology, and assignment order; move material under its owning concept. Prefer fewer, coherent leaves grouped in a concise numbered hierarchy; merge concepts only when one leaf can teach them without blurring their learning goals. Require concept explanation before practice. For Uni, omit practice questions by default and keep one essential worked example visible in an example callout. If needed, put all quiz items in `quiz.json` beside the leaf’s `index.md`; do not add a Quiz section or component to the Markdown. Docs View presents the bank through a page-level Quiz button and dialog. Each question is a JSON object with `title`, `prompt`, and `answer` Markdown strings. Keep those fields focused on the question and solution. Apply the profile’s pattern for other audience types. Keep all coverage findings outside the leaves. For every heading, require the fewest words that remain specific in context: one or two by default, three only when two cannot name the concept accurately or distinguish it from siblings. Fail longer headings unless shortening would alter an exact technical name. Remove every unnecessary verb, article, and preposition. State each removable word and give the shorter replacement. For example, fail “Choose with conditions” when “Conditions” is clear, and “Repeat with loops” when “Loop” is clear. See [Leaf: Draft](/consumer/1-usage/1-leaf/#draft) for the heading rules and [Tree: Hierarchy](/consumer/1-usage/0-tree/#hierarchy) for regrouping. Recheck every source point after restructuring.

For learning material, test each proposed title without the source filename or course week. It must tell a newcomer what the page teaches, distinguish the page from its siblings, and fit a concise reading path. A heading such as “Course Guide” or “Week 3” does not name a programming concept. Do not retain a leaf whose title promises a concept that its body does not teach.

===

===[Content]

Read the page against its sources and verify claims against their owning evidence:

| Claim                                                                           | Evidence to inspect                               |
| ------------------------------------------------------------------------------- | ------------------------------------------------- |
| 🧾 Names, dates, behaviour, constraints, and examples                           | Supplied source and current product behaviour     |
| 📦 Package names, exports, flags, schema fields, requirements, and side effects | Manifests, declarations, implementation, or tests |
| ⏳ Commands, version requirements, API names, links, and screenshots            | Current source and reachable destinations         |

Follow [Frontmatter](/consumer/1-usage/2-blocks/#frontmatter) for the strict title (48 characters) and description (85 characters) limits. Explain prerequisites and context, use plain Australian English, and keep examples runnable. For code pages, identify the language standard and compile flags the reader is expected to use; verify examples against that standard, and do not silently mix later-standard syntax into a course that uses an earlier standard. Trace an example through inputs, intermediate state, and output. Use synthetic data; avoid duplicating another leaf's reference material.

Strip leftover AI tool citation markers (`[cite]`, numbered markers such as `[cite: 1–2]` or `[cite: …]`, and `[cite_start]`) without deleting useful source links. In an editor, search for numbered markers with `\[cite:\s*\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*\]`, then search separately for `\[cite_start\]` and plain `[cite]`.

===

===[Syntax]

Follow the [Blocks reference](/consumer/1-usage/2-blocks/) for block selection. Check every used block, example, and nested block against its section, including the list and table rules. Check Markdown and MDX against the [block contract](/developer/component/blocks/); keep private assumptions and unresolved questions in the authoring brief.

### Migration

For legacy markup, follow [Migrations](/developer/repository/content-migration/) before bulk edits. Use the sanitizer in the Docs source checkout to check, apply safe fixes, recheck, inspect the diff, and build the consumer site. Recover obsolete blocks and diagram data from their original source; do not replace missing meaning with placeholders. The migration guide owns the commands, CI scan scope, and manual recovery cases.

For AI-generated content, repeat this check until it passes:

1. Scan the draft against source, structure, content, and syntax rules.
2. Repair each exact failure, then scan the whole draft again.
3. Continue to rendering only when those checks pass.

===

===[Render]

Verify what readers actually see; a successful build alone does not prove that intended content survived rendering. Use the configured preview and build commands (see [Get started: Preview](/consumer/0-configuration/0-install/#5-preview)).

Read the entire page as its intended reader, not just the changed section. At desktop and narrow widths, check whether a reader can identify the task, follow the heading hierarchy, understand each block, and find the next action without scanning a text dump. Inspect every accordion and tab in the state where its content is visible.

Inspect the rendered result in this order:

1. Open the changed route and compare it with the source.
   - Check headings, prose, lists, tables, and asides.
   - Check code, diagrams, links, images, and attachments.
   - Check interactive blocks.
2. Inspect a narrow layout and a second page.
   - Check that labels and descriptions do not leak between pages.
3. Confirm that unsupported source material stays recoverable.
   - It must not vanish or appear as raw JSON.
4. Review the build, relevant tests, and diff.

### Round trips

When conversion logic changes, check Markdown-to-value and value-to-Markdown round trips—covering heading levels, marks, list nesting, table cells, block attributes, diagrams, links, and attachments—and run browser tests when editor behaviour changes.

### Routes and assets

Moving a file or changing its number prefix alters its URL, so update incoming links and check both the old and new routes; see [Tree](/consumer/1-usage/0-tree/) for labels, ordering, and hidden pages.

Keep source images beside their page or in the owning folder, with relative paths.

Use the table below to verify structural and asset changes in local preview and again after publication.

| Change                            | Check in preview and after publication                                   |
| --------------------------------- | ------------------------------------------------------------------------ |
| 📄 Rename a page or folder        | Sidebar order, page URL, and incoming links                              |
| 🖼️ Replace an image or attachment | Relative source path, rendered image or download, and alt text           |
| 🙈 Hide a page                    | Sidebar and search visibility; access control at the web host if private |
| 🌐 Change `docs.base`             | Nested links and assets at the public base path                          |

===

===[Publish]

Trace the page through the host's supported save, release, and history workflows. Docs parses and renders content. The host supplies routes, assets, and registered custom blocks and controls authentication, permissions, persistence, publication, and asset storage. Verify those responsibilities against behaviour and records.

| Stage             | Evidence to check                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 💾 Save           | Save and reload editable content; compare its meaning with the source.                                                                                  |
| 🔀 Concurrency    | If revisions exist, confirm that concurrent edits cannot silently overwrite one another.                                                                |
| 🚀 Release        | Deploy the folder configured by `docs.out` through the site's normal process. Local preview establishes local rendering only.                           |
| 🔐 Access         | Verify authorised reads and writes and attachment ownership through the host.                                                                           |
| 🌐 Published page | Inspect the deployed route, navigation, links, content, assets, and attachment URLs. Record the source revision when available.                         |
| 🕰️ History        | Track repository Markdown and MDX in Git. Where the host has revisions, verify they remain readable and traceable to the source material and decisions. |

===

===[Record]

Leave enough evidence for another author to reproduce the outcome from source material to the published leaf, keeping all records outside the published leaf. The table below defines the four audit records required to capture the draft's hierarchy, meaning, links, blocks, artifact cleanup, routes, interaction states, attachment handling, and revision.

| Record                | What it establishes                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 📚 Source manifest    | Which sources and attachments were available, including failed collection or missing material.                     |
| ✅ Coverage audit     | How each distinct source point and explicit list item maps to its canonical leaf; keep outside the published tree. |
| 🧭 Generation trace   | How collected material and authoring decisions produced the final draft.                                           |
| 📰 Publication record | Which source revision, deployed route, interaction states, and attachment URLs were inspected.                     |

### Validation log

Every AI-generated page response must end with a concise Validation Log after the page body, kept in the accompanying response or workflow record outside the content saved as the published page. Include source coverage there: identify sources read, source-to-concept-to-leaf destinations, omissions or conflicts, inaccessible material, and checks not completed. Never paste the coverage map or source-gap inventory into a reader-facing leaf. Report failed or unverified checks truthfully rather than checking them off, and state any access or rendering limit concretely rather than claiming a check you could not perform.

The example below shows an incomplete publication check rather than marking it as passed:

:::example[Record an incomplete check]

```mdx
### Validation Log

- [x] Sources: Distinct points and conflicts accounted for.
- [x] Hierarchy and content: Reader path and claims verified.
- [x] Syntax: Blocks, fences, and sanitisation verified.
- [ ] Rendering: Build passed; narrow layout not checked.
- [ ] Publication: Deployed route and revision unavailable.
- [x] Records: Audit stored outside the leaf; limits recorded.
```

:::

===
