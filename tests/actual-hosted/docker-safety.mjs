/**
 * tests/actual-hosted/docker-safety.mjs
 * Resolves and validates the actual test launcher's local Docker socket before starting any container.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { spawnSync } from 'node:child_process';

/**
 * Validates that a Docker endpoint names an absolute local Unix socket, not a TCP or SSH host.
 *
 * @param endpoint Configured Docker API endpoint.
 *
 * @return The original validated endpoint for the explicit Docker CLI host argument.
 */
export function validateLocalDockerEndpoint(endpoint) {
  const url = new URL(endpoint);
  if (!endpoint.startsWith('unix:///') || url.protocol !== 'unix:' || url.host || url.username || url.password || url.search || url.hash || url.pathname.length < 2) {
    throw new Error('Actual hosted acceptance requires a local Docker Unix socket; remote Docker endpoints are prohibited.');
  }
  return endpoint;
}

/**
 * Resolves the user-selected Docker context without changing it, and pins all operations to its verified Unix socket.
 *
 * @param srcEnv Environment specifying the user's active Docker context or host.
 * @param isolatedEnv Docker command environment stripped of host, context, and TLS endpoint overrides.
 *
 * @return The verified local Docker socket endpoint.
 */
export function resolveLocalDockerEndpoint(srcEnv, isolatedEnv) {
  if (srcEnv.DOCKER_HOST && srcEnv.DOCKER_CONTEXT) throw new Error('Choose one local Docker host or context before actual hosted acceptance.');
  if (srcEnv.DOCKER_HOST) return validateLocalDockerEndpoint(srcEnv.DOCKER_HOST);
  const run = (args) => {
    const result = spawnSync('docker', args, { env: isolatedEnv, encoding: 'utf8' });
    if (result.status !== 0) throw new Error('Could not resolve the local Docker socket for actual hosted acceptance.');
    return result.stdout.trim();
  };
  const ctx = srcEnv.DOCKER_CONTEXT || run(['context', 'show']);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(ctx)) throw new Error('Invalid Docker context name.');
  return validateLocalDockerEndpoint(JSON.parse(run(['context', 'inspect', '--format', '{{json .Endpoints.docker.Host}}', ctx])));
}
