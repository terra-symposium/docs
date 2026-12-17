import type { JSX, ComponentProps } from 'react';
import type { DocsLocalWorkspaceProps, DocsWorkspaceProps } from '../../lib/types.js';
import { DocsWorkspace as HostedWorkspace } from './hosted.js';
import { DocsLocalWorkspace } from './local.js';
import { DocsStaticWorkspace } from './static.js';

type StaticProps = ComponentProps<typeof DocsStaticWorkspace>;
type WorkspaceProps = ({ variant: 'hosted' } & DocsWorkspaceProps) | ({ variant: 'local' } & DocsLocalWorkspaceProps) | ({ variant: 'static' } & StaticProps);

export function DocsWorkspace(props: WorkspaceProps): JSX.Element {
  if (props.variant === 'local') {
    const { variant: _, ...options } = props;
    return <DocsLocalWorkspace {...options} />;
  }
  if (props.variant === 'static') {
    const { variant: _, ...options } = props;
    return <DocsStaticWorkspace {...options} />;
  }
  const { variant: _, ...options } = props;
  return <HostedWorkspace {...options} />;
}
