/**
 * tests/harnesses/NavigationControlsHarness.tsx
 * Mounts the real shared hosted workspace with explicit synthetic navigation and access policy inputs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEffect, useState } from 'react';

// COMPONENTS
import { DocsWorkspace } from '../../src/components/workspace/Workspace.js';

// TYPES
import type { DocsHostAdapter, DocsHostTreeNode } from '../../src/lib/types.js';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders deterministic tree and account combinations without authenticating or writing to a database.
 *
 * @return The hydrated shared Docs workspace.
 */
export function NavigationControlsHarness() {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    setParams(new URLSearchParams(window.location.search));
  }, []);
  if (!params) return null;
  const auth = params.has('auth') || params.has('warrants') ? { enabled: params.get('auth') === 'true', warrantsEnabled: params.get('warrants') === 'true' } : undefined;
  const canWrite = params.get('write') === 'true';
  return (
    <DocsWorkspace
      variant="hosted"
      host={
        {
          capabilities: { read: true, write: canWrite, navigationWrite: canWrite },
          ...(auth ? { auth } : {}),
          async invoke() {
            return { error: new Error('Synthetic read-only fixture') };
          },
        } satisfies DocsHostAdapter
      }
      tree={
        Array.from({ length: Number(params.get('trees') ?? '0') }, (_, i) => ({
          type: 'branch',
          origName: `tree-${i}`,
          title: `Tree ${i + 1}`,
          permission: 'read',
          url: `/tree-${i}`,
          children: [{ type: 'branch', origName: `branch-${i}`, title: 'Guide', permission: 'read', url: `/tree-${i}/branch-${i}`, children: [] }],
        })) satisfies DocsHostTreeNode[]
      }
      title="Navigation controls"
      pathname="/tree-0"
      permission={canWrite ? 'write' : 'read'}
      staticContent
      source="Fixture content."
      userData={{ name: 'Fixture profile' }}
      onUserClick={() => {}}
    />
  );
}
