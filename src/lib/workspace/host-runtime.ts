/**
 * src/lib/workspace/host-runtime.ts
 * Creates the adapters that connect workspace actions to a host application.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { actionProxy } from '../runtime/action-proxy.js';
import { components } from '../docs/custom-components.js';

// TYPES
import type {
  DocsActionOperation,
  DocsActionResult,
  DocsCustomBlock,
  DocsHostAdapter,
} from '../types.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Returns the host adapter configured for the current Docs surface, if one is installed.
 *
 * @return The configured adapter, or `undefined` before a host installs one.
 */
// @terra-test-source docs.workspace.host.get-adapter
export function getDocsHostAdapter(): DocsHostAdapter | undefined {
  return aHost;
}

/**
 * Install host-owned storage and capability checks before mounting the Docs surface.
 *
 * @param host - Host adapter that owns Docs operations and capability checks.
 * @param customBlocks - Host-provided block renderers registered for this Docs surface.
 */
// @terra-test-source docs.workspace.host.configure
export function configureDocsHost(
  host: DocsHostAdapter,
  customBlocks: DocsCustomBlock[] = [],
): void {
  aHost = host;
  components.splice(0, components.length, ...customBlocks);
  actionProxy.invoke =
    // @terra-test-source docs.workspace.host.invoke-policy
    async <T>(op: DocsActionOperation, input?: unknown): Promise<DocsActionResult<T>> => {
      if (op.startsWith('write.') && !host.capabilities.write)
        return { error: new Error('This Docs instance is read-only.') };
      if (op.startsWith('write.attachment.') && !host.capabilities.attachments)
        return { error: new Error('Attachment changes are disabled for this Docs instance.') };
      if (op.startsWith('write.doc.reorder') && !host.capabilities.reorder)
        return { error: new Error('Reordering is disabled for this Docs instance.') };
      if (op.includes('.versions.') && !host.capabilities.history)
        return { error: new Error('History is disabled for this Docs instance.') };
      return host.invoke<T>(op, input);
    };
}
let aHost: DocsHostAdapter | undefined;
