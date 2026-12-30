/**
 * runtime/netlify/docs.mjs
 * Adapts the configured hosted Docs handler to Netlify Functions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { handleDocsRequest } from '../server.mjs';
import { config as instanceConfig, schema } from '../instance.mjs';

/**
 * Handles a request using the generated instance configuration and schema.
 *
 * @param request Incoming Netlify web request.
 *
 * @return The hosted handler response.
 */
export default async function docs(request) {
  return handleDocsRequest(request, { config: instanceConfig, schema });
}

export const config = {
  path: ['/api/docs', '/api/docs/*'],
};
