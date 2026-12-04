/**
 * src/lib/index.ts
 * Exports the public Docs types, utilities, and workspace entry points.
 */

export { Docs, ContentEditor } from '../components/docs/editor.js';
export { DocsSiteLayout } from '../components/SiteLayout.js';
export { DocsStaticWorkspace } from '../components/workspace/index.js';
export type { DocsMode, DocsProps, DocsValue } from './types.js';
export { DocsNavigation } from '../components/workspace/navigation.js';
export {
  DocsTextBlock,
  docsTextBlocks,
  DocsImage,
  docsImageRenderer,
} from '../components/docs/blocks/index.js';
export type { DocsNavNode } from './types.js';
export { renderMd } from './docs/markdown.js';
export { DocsMd, MdAccordions, MdTabs } from '../components/docs/view.js';
export type { DocsMdProps } from './types.js';
export { mdToDocsVal, docsValToMd } from './docs/markdown-model.js';
export {
  DOCS_BLOCK_FIELDS,
  defaultDocsBlock,
  DocsRichBlock,
} from '../components/docs/blocks/index.js';
export { DOCS_BLOCK_TYPES, enabledDocsBlocks, mdHeadingDepthIssues } from './docs/block-types.js';
export type { DocsBlockOpts, DocsBlockType, DocsEditorBlockType, RichBlock } from './types.js';
export { QuizBlock, QuizGenerator } from '../components/docs/quiz.js';
export { parseQuiz, parseGeneratedQuiz } from '../components/docs/quiz.js';
export type {
  QuizDocument,
  QuizQuestion,
  QuizConfig,
  QuizBlockProps,
  QuizGenerationInput,
  QuizQuestionType,
} from './types.js';
export {
  DocsWorkspace,
  DocsWorkspace as TerraDocsWorkspace,
} from '../components/workspace/index.js';
export { DocsLocalWorkspace } from '../components/workspace/index.js';
export type { DocsLocalPage, DocsLocalWorkspaceProps } from './types.js';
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
} from '../components/docs/blocks/index.js';
export { MathInline as DocsInlineMath } from '../components/docs/blocks/math.js';
export { Heading } from '../components/docs/heading.js';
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
