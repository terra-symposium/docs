/**
 * src/components/workspace/Workspace.tsx
 * Dispatches the public Docs workspace by its host variant.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { DocsWorkspace as HostedWorkspace } from './hosted.js';
import { DocsLocalWorkspace } from './local.js';
import { DocsStaticWorkspace } from './static.js';

// TYPES
import type { JSX, ComponentProps } from 'react';
import type { DocsLocalWorkspaceProps, DocsWorkspaceProps } from '../../lib/types.js';

// @terra-test-source docs.workspace.static-workspace
/**
 * Selects the hosted, local or static workspace while forwarding that variant's original props.
 *
 * @param props Discriminated workspace configuration with the selected host variant.
 *
 * @return The matching Docs workspace renderer.
 */
export function DocsWorkspace(
  props: ({ variant: 'hosted' } & DocsWorkspaceProps) | ({ variant: 'local' } & DocsLocalWorkspaceProps) | ({ variant: 'static' } & ComponentProps<typeof DocsStaticWorkspace>),
): JSX.Element {
  if (props.variant === 'local') {
    const { variant, ...options } = props;
    void variant;
    return <DocsLocalWorkspace {...options} />;
  }
  if (props.variant === 'static') {
    const { variant, ...options } = props;
    void variant;
    return <DocsStaticWorkspace {...options} />;
  }
  const { variant, ...options } = props;
  void variant;
  return <HostedWorkspace {...options} />;
}
