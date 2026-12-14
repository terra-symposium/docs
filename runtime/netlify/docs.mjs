import { handleDocsRequest } from '../server.mjs';
import { config as instanceConfig, schema } from '../instance.mjs';

export default async function docs(request) {
  return handleDocsRequest(request, { config: instanceConfig, schema });
}

export const config = {
  path: ['/api/docs', '/api/docs/*'],
};
