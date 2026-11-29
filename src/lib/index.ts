/**
 * src/lib/index.ts
 */

export { Docs } from '../components/docs/Docs.js';
export { DocsSiteLayout } from '../components/SiteLayout.js';
export { DocsStaticWorkspace } from '../components/workspace/index.js';
export type { DocsMode, DocsProps, DocsValue } from './types.js';
export { DocsNavigation } from '../components/workspace/navigation.js';
export {
  DocsTextBlock,
  docsTextBlocks,
  DocsImage,
  docsImageRenderer,
} from '../components/docs/blocks.js';
export type { DocsNavNode } from './types.js';
export { renderMd } from './docs/markdown.js';
export { DocsMd, MarkdownAccordions, MarkdownTabs } from '../components/MarkdownContent.js';
export type { DocsMdProps } from './types.js';
export { mdToDocsVal, docsValToMd } from './docs/markdown-model.js';
export { DOCS_BLOCK_FIELDS, defaultDocsBlock, DocsRichBlock } from '../components/docs/blocks.js';
export {
  DOCS_BLOCK_TYPES,
  enabledDocsBlocks,
  markdownHeadingDepthIssues,
} from './docs/block-types.js';
export type {
  DocsBlockOpts,
  DocsBlockType,
  DocsEditorBlockType,
  RichBlock,
  DocsBlockOptions,
} from './types.js';
export { DocsQuizBlock, DocsQuizGenerator } from '../components/docs/quiz.js';
export { parseDocsAuthoredQuiz, parseDocsQuiz } from '../components/docs/quiz.js';
export type {
  DocsAuthoredQuizDocument,
  DocsAuthoredQuizQuestion,
  DocsQuizConfig,
  DocsQuizBlockProps,
  DocsQuizDocument,
  DocsQuizGenerationInput,
  DocsQuizQuestion,
  DocsQuizQuestionType,
} from './types.js';
export {
  DocsWorkspace,
  DocsWorkspace as TerraDocsWorkspace,
} from '../components/workspace/index.js';
export { DocsLocalWorkspace } from '../components/workspace/index.js';
export type { DocsLocalPage, DocsLocalWorkspaceProps } from './types.js';
export { ContentEditor as DocsContentEditor } from '../components/docs/ContentEditor.js';
export {
  renderCallout,
  CodeBlock,
  renderCode,
  Embed,
  renderImage,
  renderMathBlock,
  NodesBlock,
  Raw,
  renderTable,
  TsDocs,
  DOCS_BLOCK_ICONS,
  TsDocsSelect,
  toImgMd,
  toImgAlt,
} from '../components/docs/blocks.js';
export { default as DocsInlineMath } from '../components/docs/_math_inline.js';
export { DocsHeading } from '../components/docs/heading.js';
export { ATTCH_TYPES } from './workspace/attachments.js';
export { ExportDialog } from '../components/workspace/index.js';
export type { DocsExportOpts, ExportTgt } from './types.js';
export { configureDocsHost, getDocsHostAdapter } from './workspace/host-runtime.js';
export type {
  DocsActionOperation,
  DocsActionResult,
  DocsHostOperationContracts,
  DocsResolvedRoute,
  DocsCustomBlock,
  DocsHostAdapter,
  DocsHostAttachment,
  DocsHostCapabilities,
  DocsHostDocument,
  DocsHostTreeNode,
  DocsHostUser,
  DocsWorkspaceProps,
  DocsWorkspaceProps as TerraDocsWorkspaceProps,
} from './types.js';
export type {
  DocsAttachment,
  DocsLeaf,
  DocsBranch,
  DocsTree,
  DocsGroup,
  DocsSection,
} from './types.js';
