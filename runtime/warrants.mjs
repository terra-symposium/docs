/**
 * Shared Docs warrant parsing and access checks for the hosted runtime.
 */

const GLOBAL_WRITE_WARRANTS = new Set(['docs:admin', 'docs:write', 'docs/*', 'docs/write/*']);

/**
 * Normalizes a Docs path the same way as Terra's former section and group warrants.
 *
 * @param {string} value - A document path or warrant target.
 * @returns {string} A lowercase path without its Markdown or index suffix.
 */
export function normalizeWarrantTarget(value) {
  const path = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^drafts\./u, '')
    .replace(/(?:\/index)?\.mdx?$/u, '')
    .replace(/^\/+|\/+$/gu, '');

  return (
    path
      .split('/')
      .filter(Boolean)
      .map((segment, index) => (index === 0 ? segment : segment.replace(/^\d+-/u, '')))
      .join('/') || 'index'
  );
}

/**
 * Parses a stored Docs warrant, including the former unprefixed section and group format.
 *
 * @param {string} warrant - A stored warrant value.
 * @returns {{ permission: 'read'|'write', target: string|null, scope: 'section'|'group'|'document'|null, global: boolean, legacy: boolean }|null} Its access rule.
 */
export function parseWarrant(warrant) {
  const original = String(warrant ?? '').trim();
  const value = original.toLowerCase().replace(/^drafts\./u, '');
  if (GLOBAL_WRITE_WARRANTS.has(value)) return { permission: 'write', target: null, scope: null, global: true, legacy: false };
  if (value === 'docs/read/*') return { permission: 'read', target: null, scope: null, global: true, legacy: false };

  const match = value.match(/^docs\/(read|write)\/(.+)$/u);
  if (match && match[2] !== '*') {
    const target = normalizeWarrantTarget(match[2]);
    const segmentCount = target.split('/').length;
    return {
      permission: match[1],
      target,
      scope: segmentCount === 1 ? 'section' : segmentCount === 2 ? 'group' : 'document',
      global: false,
      legacy: false,
    };
  }

  if (value.startsWith('docs/') || value.startsWith('share/')) return null;
  const target = normalizeWarrantTarget(original);
  const segmentCount = target.split('/').length;
  if (segmentCount > 2) return null;
  return { permission: 'write', target, scope: segmentCount === 1 ? 'section' : 'group', global: false, legacy: true };
}

function applies(rule, subject) {
  return rule.global || subject === rule.target || (rule.scope !== 'document' && subject.startsWith(`${rule.target}/`));
}

/**
 * Checks whether a stored warrant grants access to a Docs path.
 *
 * @param {string[]} warrants - Warrant strings stored on a user.
 * @param {string} path - Markdown document path.
 * @param {'read'|'write'} [permission='write'] - Requested access level.
 * @returns {boolean} Whether a matching warrant grants the requested access.
 */
export function hasWarrant(warrants, path, permission = 'write') {
  const subject = normalizeWarrantTarget(path);
  return (Array.isArray(warrants) ? warrants : []).some((warrant) => {
    const rule = parseWarrant(warrant);
    return Boolean(rule && (rule.permission === permission || (permission === 'read' && rule.permission === 'write')) && applies(rule, subject));
  });
}

/**
 * Resolves a user's effective access and whether a page-level grant can be changed.
 *
 * @param {string[]} warrants - Warrant strings stored on a user.
 * @param {'read'|'write'} permission - Access level displayed by the admin dashboard.
 * @param {string} resource - Markdown path without its file extension.
 * @returns {{ granted: boolean, managedHere: boolean }} Effective access and editability.
 */
export function warrantAccess(warrants, permission, resource) {
  const subject = normalizeWarrantTarget(resource);
  const rules = (Array.isArray(warrants) ? warrants : []).map(parseWarrant).filter((rule) => rule && applies(rule, subject));
  const writeRules = rules.filter((rule) => rule.permission === 'write');
  const readRules = rules.filter((rule) => rule.permission === 'read');
  const granted = permission === 'write' ? writeRules.length > 0 : writeRules.length > 0 || readRules.length > 0;
  const managedHere =
    permission === 'write' ? !writeRules.some((rule) => rule.global || rule.target !== subject) : !rules.some((rule) => rule.global || rule.permission === 'write' || rule.target !== subject);

  return { granted, managedHere };
}
