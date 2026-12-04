---
title: Markdown syntax fixture
description: Preview common Markdown renderers and preserved unknown source.
hidden: true
---

This is a local rendering sample, not a catalogue of every registered block. TypeScript references and generated quizzes need host actions; see [Host integration](/1-developer/3-component/0-host-integration/) and the [Blocks authoring guide](/0-consumer/1-authoring/2-blocks/). The sibling `quiz.json` demonstrates the static page-level quiz dialog.

## Heading

Paragraph with **bold** text.

- First
- Second

| Name  | Value |
| ----- | ----- |
| Alpha | 1     |

![Docs insert menu with the Raw content option highlighted](../../3-component/_ui/_insert-raw.png)

```ts
const value = 1;
```

$$
x^2 + y^2 = z^2
$$

Inline math stays in a sentence: $x^2 + y^2 = z^2$.

:::tip[Note]

Callout body.

:::

===[Item]

Accordion body.

===

|||[Item]

Tabs body.

|||

<Embed src="https://example.com" title="Example" />

<!-- prettier-ignore -->
<Nodes
  nodes={[
    {"id":"start","type":"process","data":{"title":"Start"}},
    {"id":"finish","type":"process","data":{"title":"Finish"}}
  ]}
  edges={[{"id":"start-to-finish","source":"start","target":"finish"}]}
/>

<UnknownWidget />

## Quiz dialog

This static leaf also has an authored question bank in its sibling `quiz.json`. View mode validates the bank and opens it from the page-level Quiz control.
