/**
 * src/components/docs/blocks/nodes.tsx
 * Flow diagram block renderer.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { cn } from '../../../lib/runtime/runtime.js';
import { decodeNodesPayload, validateNodesBlockData } from '../../../lib/runtime/nodes.js';

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import Canvas from '.././blocks/nodes/Nodes.js';

// TYPES
import type { DocsBlock, Edge, FlowNode, NodesProps } from '../../../lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Decodes Docs graph data and renders a filtered React Flow preview.
 *
 * @param diagramOpts Graph data, layout options, and presentation props for the flow canvas.
 * @param diagramOpts.className Additional classes merged into the Docs and canvas containers.
 * @param diagramOpts.nodes Serialized or typed nodes to decode and validate before rendering.
 * @param diagramOpts.edges Serialized or typed edges to decode and validate before rendering.
 * @param diagramOpts.direction Optional top-to-bottom or left-to-right graph layout.
 * @param diagramOpts.height Graph viewport height in pixels; defaults to 384 when omitted or invalid.
 * @param diagramOpts.nodeSep Optional horizontal separation between sibling nodes in the layout.
 * @param diagramOpts.rankSep Optional separation between graph ranks in the layout.
 * @param diagramOpts.proximityConnect Whether the layout may connect eligible nearby nodes automatically.
 * @param diagramOpts.showBg Whether to display the graph background grid.
 * @param diagramOpts.showCtrls Whether to display graph controls.
 *
 * @return A Docs diagram container with the validated graph and requested layout options.
 */
function NodesRenderer(
  diagramOpts: NodesProps & {
    className?: string;
  },
): JSX.Element {
  const { className, nodes: rawNodes, edges: rawEdges, direction, height, nodeSep, rankSep, proximityConnect, ...rest } = diagramOpts;
  const issue = validateNodesBlockData(rawNodes, rawEdges);
  if (issue)
    return (
      <div className="my-4 rounded border border-destructive-7 p-3 text-sm text-destructive-11" data-docs-node-error="true" role="alert">
        {issue}
      </div>
    );
  const resolvedHeight = Number.isFinite(Number(height)) ? Number(height) : 384;
  return (
    <ErrBoundary name="Nodes">
      <div
        className={cn('block not-prose relative m-0 flow-root transition-all duration-200 [&>:first-child]:!mt-0 [&>:last-child]:!mb-0 [&_.flow-node-handle]:invisible', className)}
        data-docs-editor-block="Nodes"
        style={{ height: resolvedHeight, width: '100%' }}
        contentEditable={false}
        suppressContentEditableWarning
      >
        <Canvas
          {...rest}
          height={resolvedHeight}
          {...(direction === undefined ? {} : { direction })}
          {...(nodeSep === undefined ? {} : { nodeSep })}
          {...(rankSep === undefined ? {} : { rankSep })}
          {...(proximityConnect === undefined ? {} : { proximityConnect })}
          nodes={decodeNodesPayload(rawNodes).filter((n): n is FlowNode => {
            if (!n || typeof n !== 'object') return false;
            const val = n as Record<string, unknown>;
            return typeof val.id === 'string' && Boolean(val.data && typeof val.data === 'object');
          })}
          edges={decodeNodesPayload(rawEdges).filter((e): e is Edge => {
            if (!e || typeof e !== 'object') return false;
            const val = e as Record<string, unknown>;
            return typeof val.id === 'string' && typeof val.source === 'string' && typeof val.target === 'string';
          })}
          className={className}
        />
      </div>
    </ErrBoundary>
  );
}

/**
 * Renders a Portable Text nodes block through the Docs flow canvas.
 *
 * @param b Portable Text nodes block with graph data and optional layout settings.
 *
 * @return The nodes block inside its rendering error boundary.
 *
 * @docsId diagrams
 * @docsPageSlug nodes
 * @docsUseWhen A process, dependency, or decision is clearer as connected nodes than as a short list.
 * @docsConstraint Use a diagram only when its connections clarify the idea.
 * @docsConstraint Keep explanatory prose outside the diagram.
 * @docsConstraint In Markdown, provide valid JSON arrays for `nodes` and `edges`.
 * @docsConstraint Every edge must point to an existing source and target node.
 * @docsDo Match each node type to its role.
 * @docsDo Keep each node and edge on one line.
 * @docsDo Preview labels and connections.
 * @docsDont Do not add a diagram when it only repeats labels or a linear list.
 * @docsDont Do not point edges to missing nodes.
 * @docsDont Do not use empty node or edge arrays.
 * @docsDont Do not use a node type for the wrong role.
 * @docsTip Prefer a list for a short sequence.
 * @docsRenderKind nodes
 * @docsDemo `{"_type":"nodes","direction":"LR","height":220,"nodes":[{"id":"author","type":"origin","data":{"title":"Author writes"}},{"id":"docs","type":"process","data":{"title":"Docs renders"}},{"id":"reader","type":"terminator","data":{"title":"Reader sees result"}}],"edges":[{"id":"author-docs","source":"author","target":"docs"},{"id":"docs-reader","source":"docs","target":"reader"}]}`
 * @docsTip Use a table for repeated attributes.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-nodes.png | Docs Insert content menu with Nodes highlighted
 * @docsInsertionStep Choose + Insert content → Nodes.
 * @docsInsertionStep Add nodes and connect each edge to an existing node.
 * @docsInsertionStep Preview labels and connections.
 * @docsSyntax
 * ```mdx
 * <Nodes
 *   nodes={[
 *     { "id": "edit", "type": "origin", "data": { "title": "Docs receives edit" } },
 *     { "id": "save", "type": "terminator", "data": { "title": "Host saves value" } }
 *   ]}
 *   edges={[{ "id": "edit-save", "source": "edit", "target": "save" }]}
 * />
 * ```
 * @docsRenderedExample
 * The relationship is shown as a flow: Docs receives edit → Host saves value.
 * @docsParameter b | DocsBlock<'nodes'> | Authored node graph with layout settings.
 * @docsParameter direction | "TB" or "LR" | Arranges diagram ranks vertically or horizontally.
 * @docsParameter height | number | Sets the rendered canvas height in pixels.
 * @docsParameter nodeSep | number | Sets horizontal spacing between sibling nodes.
 * @docsParameter rankSep | number | Sets spacing between connected graph ranks.
 */
export function NodesBlock({ block: b }: { block: DocsBlock<'nodes'> }): JSX.Element {
  const height = Number(b.height);
  return (
    <ErrBoundary name="NodesBlock">
      {/* prettier-ignore */}
      <NodesRenderer
        {...(b.nodes === undefined ? {} : { nodes: b.nodes as unknown as NonNullable<NodesProps['nodes']>, })}
        {...(b.edges === undefined ? {} : { edges: b.edges as unknown as NonNullable<NodesProps['edges']>, })}
        {...(b.direction === 'TB' || b.direction === 'LR' ? { direction: b.direction } : {})}
        {...(Number.isFinite(height) ? { height } : {})}
        {...(b.nodeSep === undefined ? {} : { nodeSep: b.nodeSep })}
        {...(b.proximityConnect === undefined ? {} : { proximityConnect: b.proximityConnect })}
        {...(b.rankSep === undefined ? {} : { rankSep: b.rankSep })}
        {...(typeof b.showBg === 'boolean' ? { showBg: b.showBg } : {})}
        {...(typeof b.showCtrls === 'boolean' ? { showCtrls: b.showCtrls } : {})}
        {...(typeof b.className === 'string' ? { className: b.className } : {})}
      />
    </ErrBoundary>
  );
}

Object.assign(NodesRenderer, { displayName: 'DocsNodesRenderer' });
Object.assign(NodesBlock, { displayName: 'DocsNodesBlock' });
