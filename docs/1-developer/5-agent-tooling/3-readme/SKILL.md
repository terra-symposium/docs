---
name: readme-standardisation
description: Write reader-focused repository, package, and folder READMEs.
skill: true
metadata:
  related-files:
    - docs/1-developer/0-repository/1-root-files.md
    - docs/1-developer/5-agent-tooling/1-skill-authoring.md
---

# README standardisation

Use the [README template](https://github.com/Terra-Symposium/docs/blob/main/docs/1-developer/5-agent-tooling/3-readme/README.template.md) as a starting point. Its headings are suggestions, not a required outline. This skill covers repository, package, and folder READMEs.

## Workflow

Follow the reader's path from first question to successful next action.

1. Inspect the worktree and existing README.
2. Read project instructions and the sources behind README claims.
3. Identify the primary reader and their immediate task.
4. Draft around verified facts and the reader's workflow.
5. Review the README and run a relevant Markdown check.

Preserve unrelated edits. For a repository-wide change, inventory root, package, and folder READMEs before editing so their roles and links stay consistent.

### Verify claims

Check project instructions, manifests, scripts, workflows, environment examples, build settings, deployment configuration, and existing documentation. Trace commands, ownership, links, and behavior to current sources. Do not infer release or security claims from names alone.

## Write for the reader

Lead with the project or package name and a short, factual description. Say what it does and who it helps. Keep a distinctive project voice where it fits, while making behavior and safety claims precise.

| README type       | Help the reader answer                                    |
| ----------------- | --------------------------------------------------------- |
| Repository        | What is this, and how do I start or contribute?           |
| Published package | How do I install it and use its public API or CLI?        |
| Folder            | What context or instructions are specific to this folder? |

For packages, verify runtime requirements, install commands, and examples against the published interface. Keep a folder README only when it adds local context or instructions.

### Choose useful sections

Include only sections that help the reader act or understand an important boundary. Common options include:

- Overview and getting started
- Usage and configuration
- Validation and contribution
- Deployment or release lifecycle
- Repository contents and documentation
- Security, limitations, and license

Group information by the reader's workflow. Put setup under Configuration when that reads naturally. Put lifecycle, repository contents, or hygiene under Contributing when they support contributor tasks. Give Releases or Deployment a separate section when it has enough detail.

## Example heading structure

This outline is one possible shape for a small application README. Rename, reorder, or remove sections to fit the project.

```md
# Project name

## Overview

## Getting started

### Prerequisites

### Install and run

## Usage

## Configuration

## Development

### Checks

## Deployment

## Limitations

## Contributing

## License
```

## Structure and voice

Use prose for explanations, bullets for independent facts, and numbered steps for ordered actions. Use a table only for stable lookups or real comparisons. Keep examples close to the concept they explain.

- Keep list items focused on one point.
- Keep each list item to 75 visible characters or fewer.
- Group lists longer than five items under useful categories.
- Do not use consecutive lists to disguise one long list.
- Keep tables concise and avoid repeating the same facts.

Keep deployment details together. Record the host, public URL, publish directory, build command, runtime, or secret requirements once where contributors need them. Separate public client settings from secrets.

The root README is the repository entry point. Do not add a `docs/README.md` that only links back to the root or repeats its navigation. Before removing an existing index, check whether the Docs site, links, or tooling rely on it; move useful content and update references first.

Keep shared setup in the root README and package-specific setup beside the package. Link to canonical guides for long procedures, API references, assessment material, and detailed data or licensing policies. Preserve essential warnings when readers could otherwise misuse the project.

## Review

Check spelling, commands, paths, URLs, versions, environment variables, license claims, and local links against current sources. Remove placeholders, empty or duplicate sections, and stale content. Run the repository's relevant Markdown or documentation check when available.

The optional [README audit](https://github.com/Terra-Symposium/docs/blob/main/docs/1-developer/5-agent-tooling/3-readme/scripts/audit_readmes.py) checks mechanical errors only. It checks local target paths, placeholders, headings, and fenced code blocks. It does not validate link fragments or external URLs, or judge completeness, accuracy, tone, or section order.
