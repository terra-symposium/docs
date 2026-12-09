import { handleAuthRequest } from '../server.mjs';
import { config, schema } from '../instance.mjs';

function requestFromEvent(event) {
  const headers = new Headers(event.headers ?? {});
  for (const [name, values] of Object.entries(event.multiValueHeaders ?? {})) {
    headers.delete(name);
    for (const value of values) headers.append(name, value);
  }
  const host = headers.get('x-forwarded-host') || headers.get('host') || 'localhost';
  const protocol = headers.get('x-forwarded-proto')?.split(',')[0] || 'https';
  const url = new URL(event.path || '/', `${protocol}://${host}`);
  for (const [name, value] of Object.entries(event.queryStringParameters ?? {})) {
    if (value !== null && value !== undefined) url.searchParams.set(name, value);
  }
  const body = event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64') : event.body) : undefined;
  return new Request(url, {
    method: event.httpMethod || 'GET',
    headers,
    ...(body && !['GET', 'HEAD'].includes(event.httpMethod || 'GET') ? { body } : {}),
  });
}

async function lambdaResponse(response) {
  const headers = Object.fromEntries(response.headers);
  const cookies = response.headers.getSetCookie();
  const multiValueHeaders = cookies.length ? { 'set-cookie': cookies } : {};
  delete headers['set-cookie'];
  return {
    statusCode: response.status,
    headers,
    ...(cookies.length ? { multiValueHeaders } : {}),
    body: Buffer.from(await response.arrayBuffer()).toString('base64'),
    isBase64Encoded: true,
  };
}

export const handler = async (event) => {
  const request = requestFromEvent(event);
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/auth/')) {
    const suffix = url.pathname.replace(/^\/.+?\/api\/auth/u, '');
    url.pathname = `/api/auth/${suffix.replace(/^\//u, '')}`;
  }
  return lambdaResponse(await handleAuthRequest(new Request(url, request), { config, schema }));
};
