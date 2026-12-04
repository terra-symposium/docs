---
title: Package source
description: Locate the public components, runtime, styles, and library exports.
---

## Find the package implementation

`src/` is the source for the reusable `@terra-symposium/docs` package. Its public entry points are declared in root `package.json` and collected in `src/lib/index.ts`; Astro-specific exports are assembled separately.

| Area         | Entry point                                               | Responsibility                                                                |
| ------------ | --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Docs UI      | `src/components/docs/`                                    | Markdown editor/viewer and portable content blocks.                           |
| Workspaces   | `src/components/workspace/`                               | Local, static, and host-backed workspace surfaces.                            |
| Data table   | `src/components/datatable/`                               | Exported configurable table component and editing features.                   |
| Runtime      | `src/lib/docs/`, `src/lib/workspace/`, `src/lib/runtime/` | Parsing, state, routing, and host contracts.                                  |
| Flow         | `src/lib/flow/`                                           | Diagram layout and renderer support.                                          |
| Assets       | `src/assets/loading-boulder/`                             | The editor imports the loading GIF; the folder also keeps its original image. |
| Styles       | `src/styles/prose.css`                                    | Prose behavior and required vendor style integration.                         |
| Declarations | `src/lib/types.ts`, `src/assets.d.ts`                     | Shared types and asset module declarations.                                   |

Generated styles and block reference data are built into `dist/`; change the source or [build scripts](/1-developer/1-implementation/1-scripts/), not the generated copy. The [Scripts guide](/1-developer/1-implementation/1-scripts/) traces the block TSDoc annotations into the generated consumer Blocks guide and explains how to review the result. Component contracts are summarized in [API reference](/1-developer/3-component/1-api-reference/), and host wiring is in [Host integration](/1-developer/3-component/0-host-integration/).

## Keep the package boundary intact

`src/` provides reusable behavior. Static page routing and consumer project defaults belong in [site](/1-developer/1-implementation/2-site/) and [template](/1-developer/2-lifecycle/0-template/). Verify a source change with the related [tests](/1-developer/2-lifecycle/1-tests/) before building a release.
