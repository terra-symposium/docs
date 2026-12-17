---
name: docs-content-compare
description: Compare Docs content with a complete feature coverage matrix.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks/index.mdx
---

# Compare Docs content

**Purpose**

Show what each source covers, omits, or contradicts so the reader can make a grounded decision about overlap and gaps.

**Use when**

- Comparing two or more documents, products, workflows, or areas of guidance.
- A decision depends on shared, unique, missing, partial, or conflicting information.

**Method**

1. Read every source in scope and identify each distinct feature, claim, or requirement.
2. Normalize equivalent points under one concise row label. Split compound points when sources cover only part of them.
3. Build one matrix containing the union of all distinct points. Use one row per point and one column per source or compared area.
4. Mark each source column with **✓** when it covers the row and **✗** when it does not. Add a **Notes** column to identify partial coverage, conflicts, unknowns, or important differences; cite the relevant source by its table heading.
5. Check that every source-specific point has a row, every mark is supported by the source, and conflicts remain unresolved unless evidence settles them.

**Return**

Give a short result, then the complete coverage matrix. The matrix must represent all distinct content across the sources; do not leave unique features or claims only in summary prose. Use the Notes column for interpretation that the coverage marks cannot express. Keep the source inventory and unresolved evidence in the work record when the comparison informs a content change.

**Example**

:::example[Compare product features]

|||[Prompt]

Task: Compare Product A and Product B for a team choosing a support platform. Include every feature named by either source.

|||

|||[Response]

**Result:** Product A documents every listed feature. Product B documents JSON export instead of CSV, lacks offline access, and supports SAML SSO; Product A's SSO protocol is unspecified.

| Feature                    | Product A | Product B | Notes                                                              |
| -------------------------- | :-------: | :-------: | ------------------------------------------------------------------ |
| 📥 Import customer records |     ✓     |     ✓     | Both describe CSV import.                                          |
| 📤 Export records to CSV   |     ✓     |     ✗     | Product B documents JSON export only.                              |
| 📴 Work offline            |     ✓     |     ✗     | Product A documents offline mode.                                  |
| 🔐 Export audit history    |     ✗     |     ✓     | Product B documents this feature.                                  |
| 🧩 SSO integration         |     ✓     |     ✓     | Product B supports only SAML; Product A's protocol is unspecified. |

|||

:::
