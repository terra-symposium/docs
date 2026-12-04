---
title: Fixtures
description: Find rendered examples and separate them from test-only browser harnesses.
---

## Choose a fixture by the behavior you need to see

`docs/1-developer/4-fixture/` contains pages served by the Developer Docs site. They let a reviewer inspect real Markdown blocks or an interactive package component in the browser. The Markdown syntax, Code, Controls, and Nodes leaves are hidden from the sidebar to keep navigation compact; use their links here to open them directly. Data table is visible in the tree. Fixtures are examples, not assertions.

`tests/harnesses/` serves a different purpose. Those Astro and React harnesses create controlled states for automated tests, including editor, workspace, routing, and parity cases. Keep transient test setup there rather than adding it to the navigable fixture tree.

| Need                              | Start here                                              | Follow up in                                                |
| --------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| Preview common Markdown renderers | [Markdown syntax](/1-developer/4-fixture/1-all-blocks/) | [Blocks authoring guide](/0-consumer/1-authoring/2-blocks/) |
| Inspect highlighted code and copy | [Code](/1-developer/4-fixture/2-code/)                  | `src/components/docs/blocks/`                               |
| Inspect tabs and accordions       | [Controls](/1-developer/4-fixture/3-controls/)          | [Package source](/1-developer/1-implementation/3-src/)      |
| Inspect data-table editing        | [Data table](/1-developer/4-fixture/4-data-table/)      | [Package source](/1-developer/1-implementation/3-src/)      |
| Inspect a Nodes diagram           | [Nodes](/1-developer/4-fixture/5-nodes/)                | [Blocks authoring guide](/0-consumer/1-authoring/2-blocks/) |
| Add a controlled test state       | `tests/harnesses/`                                      | [Testing](/1-developer/2-lifecycle/1-tests/)                |
| Verify static site output         | Open the local Docs route                               | [Site guide](/1-developer/1-implementation/2-site/)         |

## Keep examples useful

Give each fixture one behavior to inspect and enough realistic content to expose layout or state. Use synthetic data. If a case needs a deterministic mock, a failure state, or test-only controls, put that setup in `tests/harnesses/`. Link new fixture pages from this guide and the Developer landing page when they add a new behavior family.
