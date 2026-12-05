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

Use the [README template](https://github.com/Terra-Symposium/docs/blob/main/docs/1-developer/5-agent-tooling/3-readme/0-readme-template.md) as a starting point. Follow its standard section order where content applies; omit empty sections and keep folder-specific readmes concise. This skill covers repository, package, and folder READMEs.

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

Lead the Overview with a short prose opener that says what the project or package does and who it helps. Follow it with concise `Features` and `Limitations` bullets when those facts help readers choose or use the project. Keep a distinctive project voice where it fits, while making behavior and safety claims precise.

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

## Standard heading structure

Use this structure for repository and package READMEs. Include applicable sections and omit empty sections. Keep specialized folder readmes focused on local instructions while using this structure where it fits.

```md
# Project name

## Overview

- **Features:** Summarise the main capabilities when useful.
- **Limitations:** State important boundaries when they affect use.

## Configuration

### Prerequisites

### Installation

### Usage

## Development

### Local servers

### Deployment

### Checks

### Contributing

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

For repositories with local web servers, give the root README a `Development` >
`Local servers` section that lists every supported local app, docs, preview, and
interactive test-harness server. Put each start command in its own one-command
`sh` block so an editor's Run action starts only that server. For Zed projects,
add a workspace `.zed/tasks.json` task tagged `bash-script` that runs the selected
fenced block. Add the task in each repository too when it may be opened as its
own Zed project. Zed's default Bash runnable can otherwise try to execute the
README file instead of the block. Keep installation and build commands in
separate blocks. Configure browser-based servers to open their actual local
page on startup; name the local URL or port and any setup prerequisite. Do not
invent a web server for command-line-only projects; state when none exists.

The root README is the repository entry point. Do not add a `docs/README.md` that only links back to the root or repeats its navigation. Before removing an existing index, check whether the Docs site, links, or tooling rely on it; move useful content and update references first.

Keep shared setup in the root README and package-specific setup beside the package. Link to canonical guides for long procedures, API references, assessment material, and detailed data or licensing policies. Preserve essential warnings when readers could otherwise misuse the project.

## Review

Check spelling, commands, paths, URLs, versions, environment variables, license claims, and local links against current sources. For every README in scope, verify relative links resolve from that README's directory, including filenames with spaces and fragments where supported. For external links, check the exact target URL; distinguish a failed request, authentication wall, or robots block from a missing page, and correct only confirmed stale targets. For each public demo or deployment link, inspect the owning host configuration and verify the exact live route resolves to the intended app; a working domain root or HTTP success alone does not prove a nested route works. Check moved applications against the destination site's current route manifest and homepage/project links. When a project is featured on another site but its demo is not mounted there, link to the featured project and label any separate live demo with its actual host. Remove placeholders, empty or duplicate sections, and stale content. Run the repository's relevant Markdown or documentation check when available.

The optional [README audit](https://github.com/Terra-Symposium/docs/blob/main/docs/1-developer/5-agent-tooling/3-readme/scripts/audit_readmes.py) checks mechanical errors only. It checks local target paths, placeholders, headings, and fenced code blocks. It does not validate link fragments or external URLs, or judge completeness, accuracy, tone, or section order.
