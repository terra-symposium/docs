/**
 * src/components/workspace/index.ts
 *
 * Public entry points for hosted, local, and static Docs workspaces.
 */

/*//////////////////////////////////////////////////
PUBLIC EXPORTS
//////////////////////////////////////////////////*/

export { DocsWorkspace } from './hosted.js';
export { DocsLocalWorkspace, findDocsLocalPage } from './local.js';
export { DocsStaticWorkspace } from './static.js';
export { ExportDialog } from './export.js';
