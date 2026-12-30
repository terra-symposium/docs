/**
 * runtime/netlify/auth.mjs
 * Adapts the configured hosted Auth handler to Netlify Functions.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { handleAuthRequest } from '../server.mjs';
import { config as instanceConfig, schema } from '../instance.mjs';

/**
 * Handles a request using the generated instance configuration and schema.
 *
 * @param request Incoming Netlify web request.
 *
 * @return The hosted handler response.
 */
export default async function auth(request) {
  return handleAuthRequest(request, { config: instanceConfig, schema });
}

export const config = {
  path: '/api/auth/*',
};
