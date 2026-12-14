import { handleAuthRequest } from '../server.mjs';
import { config as instanceConfig, schema } from '../instance.mjs';

export default async function auth(request) {
  return handleAuthRequest(request, { config: instanceConfig, schema });
}

export const config = {
  path: '/api/auth/*',
};
