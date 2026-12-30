/**
 * tests/actual-hosted/docker-safety.test.mjs
 * Verifies Docker endpoint guards without creating or contacting a Docker daemon.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLocalDockerEndpoint, validateLocalDockerEndpoint } from './docker-safety.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('actual hosted Docker operations require an explicitly local Unix socket', () => {
  for (const endpoint of ['unix:///var/run/docker.sock', 'unix:///Users/test/.docker/run/docker.sock']) {
    assert.equal(validateLocalDockerEndpoint(endpoint), endpoint);
    assert.equal(resolveLocalDockerEndpoint({ DOCKER_HOST: endpoint }, {}), endpoint);
  }
  for (const endpoint of ['tcp://127.0.0.1:2375', 'tcp://docker.example.test:2376', 'ssh://docker.example.test', 'unix://host/docker.sock', 'unix:///', 'unix:///var/run/docker.sock?remote=1']) {
    assert.throws(() => validateLocalDockerEndpoint(endpoint));
    assert.throws(() => resolveLocalDockerEndpoint({ DOCKER_HOST: endpoint }, {}));
  }
  assert.throws(() => resolveLocalDockerEndpoint({ DOCKER_HOST: 'unix:///var/run/docker.sock', DOCKER_CONTEXT: 'other' }, {}));
});
