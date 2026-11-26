---
title: Blocks
description: Choose Docs blocks to clarify a reader's task.
---

## Choosing blocks

Start with the reader's question and the relationship the page must show. Pick the block that makes that relationship easier to follow.

| 🧭 Reader need                   | Block              |
| -------------------------------- | ------------------ |
| 📖 Explain an idea               | Prose and headings |
| 📋 Group parallel facts or steps | Markdown list      |
| 🔀 Show flow or dependencies     | Nodes diagram      |
| 📊 Compare shared fields         | Table              |
| 🖼️ Explain a visual relationship | Image or diagram   |
| 🧪 Show one worked example       | Example aside      |
| ↔️ Compare parallel methods      | Tabs               |
| 🗂️ Reveal optional peer details  | Accordions         |

The table is a quick choice guide. Follow the sections below for each block's rules and rendered example.

:::caution[Recheck the hierarchy]

When new material changes a relationship, revisit the headings, order, and groups. Source order and supplied groups do not decide the reader's path.

:::

:::note[Read a block example]

Each block example pairs authoring guidance with its source and rendered preview. In Edit mode, use **+ Insert content** for supported blocks. Check the result in View mode as well.

:::

## Frontmatter

The title, description, route, and content identify a leaf. Follow the generated example below.

===[Frontmatter example]

<DocsBlock data='{"_type":"blockGuidance","id":"frontmatter"}' />

===

## Native blocks

### Prose and headings

Keep each paragraph on one idea. Treat paragraphs over 400 characters as a review signal. Move every sentence under the heading where it advances the explanation.

Put definitions in a labeled list item or table row. Keep relationships and reasoning in prose. If prose contains parallel points, make them a real Markdown list.

Use only H2 and H3 in Docs Markdown. The renderer rejects H4–H6 Markdown and HTML headings on every leaf. Keep each H2 focused and use H3 only for its true subconcepts.

===[Prose example]

<DocsBlock data='{"_type":"blockGuidance","id":"prose"}' />

===

### Lists and links

Give each list one clear purpose and each item one point, at most 75 visible characters including link labels and inline code. Split compound items when they contain separate facts or actions. A list over five items must be grouped under meaningful categories or changed to a more suitable structure; consecutive lists do not make a long list shorter. Number steps only when order matters. Use descriptive link text and check that each destination opens.

===[Lists and links example]

<DocsBlock data='{"_type":"blockGuidance","id":"lists-and-links"}' />

===

### Code

===[Code example]

<DocsBlock data='{"_type":"blockGuidance","id":"code"}' />

===

### Tables

Introduce a table with prose that names the comparison and why it belongs here. Follow it with an interpretation or transition. Never place tables back to back; explain their relationship or combine them when they share one comparison.

Show a history once, in one chronological table with date, event, and significance. Put definitions in rows with columns such as **Term**, **Description**, and **Examples**. Add meaningful emoji to the independent category axis when it helps scanning; omit decorative emoji.

===[Tables example]

<DocsBlock data='{"_type":"blockGuidance","id":"tables"}' />

===

## Visual blocks

### Diagrams

Use Nodes for flow, dependencies, hand-offs, and state. In Markdown, write `nodes` and `edges` as valid JSON arrays with double-quoted keys and strings and no trailing commas. Preview every diagram to confirm it renders as a diagram.

===[Diagram example]

<DocsBlock data='{"_type":"blockGuidance","id":"diagrams"}' />

===

### Images

Crop source images to the relevant content. Remove surrounding document headings and unrelated material. Keep meaningful labels, add specific alt text, and explain nearby what readers should notice. Do not show a caption in the rendered page.

===[Image example]

<DocsBlock data='{"_type":"blockGuidance","id":"images"}' />

===

### Embeds

===[Embed example]

<DocsBlock data='{"_type":"blockGuidance","id":"embeds-and-custom-blocks"}' />

===

## Interactive blocks

### Tabs

Use tabs for related, parallel methods, versions, or configurations that answer the same question. Put each option's full explanation and example inside its tab. Keep shared facts outside. Do not hide a dependent sequence in tabs.

===[Tabs example]

<DocsBlock data='{"_type":"blockGuidance","id":"tabs"}' />

===

### Accordions

An accordion group is a run of at least two adjacent, titled disclosures under one descriptive heading. Each disclosure is one item in the group. Use the group only when those items are optional, self-contained peers of the same kind and readers benefit from opening them independently. Repeated worked examples or troubleshooting cases may qualify, but never mix item kinds within a group. Keep each item's instructions, examples, conditions, and expected result together. Practice questions belong in a sibling `quiz.json` file when the lesson requires a quiz, not in accordion groups. A single disclosure, a timetable, a single subject, a dependent sequence, or essential orientation does not qualify: keep it visible in the page hierarchy, with one-off examples in a `:::example` callout. Accordions change presentation only; they are not a reason to summarize, omit, defer content to an attachment, or compress a long page.

Worked examples and troubleshooting cases may qualify when each item can be read independently. Quiz questions belong in a sibling `quiz.json`, never in accordions. For example size and callout rules, see [Asides](#asides).

For university lessons, show an essential worked example in a `:::example[Worked example]` callout immediately after the explanation it demonstrates. Keep that aside to about 80 words or one code fragment of at most 8 lines; it must show one concrete input or situation, the essential reasoning, and the result. Never put a whole program, paired client/server files, several code blocks, a long table, or setup steps in an example callout. Move a substantial demonstration into a named subsection with ordinary prose and fenced code, or into complete parallel method tabs. Never label worked examples as tips or move them to an end-of-page collection. Remove a redundant example if it adds no distinct learning. Use `:::tip` for a short tip or warning; do not wrap a quiz prompt or answer in a callout. By default, omit practice questions; add a quiz only when the reader goal or source material requires one. Put all quiz data in `quiz.json` beside the leaf’s `index.md`; do not add a Quiz heading or component to the Markdown. Never scatter questions beneath the concepts they test. The JSON object contains `title` and `questions`; each question has `title`, `prompt`, and `answer` strings. Keep each string focused on its question or solution. The page-level **Quiz** button opens a dialog that shows one question at a time and reveals the answer on demand. Do not use an accordion for each quiz question. This pattern does not qualify ordinary prose, a schedule, or one-off essential content for an accordion. Keep task labels concise. The normal reading path must expose essential explanations and subject information.

Before publication, list every tab group and accordion group in the agent-side critique record and state which rule it satisfies: name at least two exact peer item titles in each accordion group and why readers benefit from opening them independently, or name the related parallel topics and shared comparison question for each tab set. Quiz questions belong in the sibling `quiz.json` file and never count as qualifying accordion items. Reject a single disclosure, a mismatched set, or a group whose only reason is that the page is long, the content arrived together, or the items are convenient to hide. Do not group a worked example with a practice task or mix examples with explanations. Verify that every `:::example` stays within the compact callout limit; complete programs, paired files, long tables, and setup procedures must appear as ordinary lesson content or inside parallel method tabs. Check the rendered callout at normal reading size. Verify examples use the `example` aside and the default page still teaches its subject and exposes essential information without opening a block.

=== [Accordion example]

<DocsBlock data='{"_type":"blockGuidance","id":"accordions"}' />

===

### Quiz

Quiz content is JSON only. Put a source-controlled bank in `quiz.json` beside the leaf’s `index.md`. Its object has a `title` and `questions` array; each question has a `title`, plus focused `prompt` and `answer` Markdown strings. Do not place callouts, tabs, or accordions inside them. Keep quiz data out of the Markdown. The static Docs site discovers and validates the sibling file, then presents it through a page-level **Quiz** button and dialog. Local or remote hosts using `DocsLocalWorkspace` or `DocsWorkspace` pass the parsed bank as `authoredQuiz`.

For a generated quiz, `<Quiz />` requests a host-backed quiz and needs no authored question data.

Example `quiz.json`:

```json
{
  "title": "Queue growth",
  "questions": [
    {
      "title": "Growth rate",
      "prompt": "Arrival is 500 packets/s and service is 350 packets/s. Find the growth rate.",
      "answer": "The queue grows at 150 packets/s while it is not full."
    }
  ]
}
```

Save the JSON file in the same leaf folder as `index.md`.

===[Quiz example]

<DocsBlock data='{"_type":"blockGuidance","id":"quiz"}' />

===

## Extensions

### Asides

Choose the callout kind that matches the reader's need:

| 🧭 Kind    | Use it for                      |
| ---------- | ------------------------------- |
| 📝 Note    | Background or a definition      |
| 💡 Tip     | Practical advice                |
| ⚠️ Caution | A likely pitfall                |
| 🚨 Warning | A serious issue                 |
| ⛔ Danger  | A forbidden or high-risk action |
| 🧪 Example | Concrete behavior               |

Keep required explanations and steps in the reading path. Place each aside beside the concept or decision it changes.

Use `:::example[Worked example]` for one compact example beside the concept it teaches. Keep it to about 80 words or one code fragment of at most 8 lines. Put a substantial explanation, program, or procedure in ordinary lesson content. Close the aside with the same number of colons used to open it.

Use `:::tip` for one short tip or warning. Do not use it for a quiz question or answer.

===[Aside example]

<DocsBlock data='{"_type":"blockGuidance","id":"asides"}' />

===

### Math

===[Math example]

<DocsBlock data='{"_type":"blockGuidance","id":"math"}' />

===

### Custom blocks

===[Custom block example]

<DocsBlock data='{"_type":"blockGuidance","id":"custom-blocks"}' />

===

### TypeScript docs

===[TypeScript example]

<DocsBlock data='{"_type":"blockGuidance","id":"typescript-docs"}' />

===

For shared block contracts and host configuration, see the [API reference](../../../developer/component/blocks/).
