/**
 * tests/cloud-playground/safety.mjs
 * Enforces disposable local database and network binding constraints for actual hosted tests.
 */

const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
/**
 * Verifies explicit opt-in and restricts PostgreSQL access to a uniquely named loopback test database.
 *
 * @param val PostgreSQL connection URL from the test environment.
 * @param disposableFlag Exact opt-in flag supplied by the caller.
 *
 * @return Validated PostgreSQL URL.
 */
export function validateDatabaseUrl(val, disposableFlag) {
  if (disposableFlag !== '1') throw new Error('CLOUD_PLAYGROUND_DISPOSABLE_DB=1 is required');
  if (typeof val !== 'string' || !val) throw new Error('CLOUD_PLAYGROUND_DATABASE_URL is required');
  let url;
  try {
    url = new URL(val);
  } catch {
    throw new Error('CLOUD_PLAYGROUND_DATABASE_URL must be a valid PostgreSQL URL');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Playground database must use PostgreSQL');
  if (!loopbackHosts.has(url.hostname.toLowerCase())) throw new Error('Playground database host must be loopback');
  if (!/^terra_docs_playground_test_[a-f0-9]{12}$/.test(decodeURIComponent(url.pathname.slice(1))))
    throw new Error('Playground database name must be a unique terra_docs_playground_test_<12 hex> name');
  return url;
}

/**
 * Selects the loopback listener unless binding elsewhere was explicitly enabled.
 *
 * @param host Requested listener address.
 * @param allowNonLoopback Whether non-loopback binding was expressly authorized.
 *
 * @return Allowed listener address.
 */
export function validateBindHost(host, allowNonLoopback = false) {
  if (!host || loopbackHosts.has(host.toLowerCase())) return host || '127.0.0.1';
  if (allowNonLoopback) return host;
  throw new Error('Non-loopback playground binding requires CLOUD_PLAYGROUND_ALLOW_NON_LOOPBACK_BIND=1');
}

/**
 * Checks that the requested or default listener port is within the valid TCP port range.
 *
 * @param val Requested port.
 * @param fallback Port used when the request is absent.
 *
 * @return Valid integer port.
 */
export function validatePort(val, fallback = 3000) {
  const port = Number(val ?? fallback);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Playground port must be an integer from 1 to 65535');
  return port;
}
