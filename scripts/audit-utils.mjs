/**
 * scripts/audit-utils.mjs
 * Shared normalization for rendered code comparisons.
 */
// hygiene-ignore single-use -- This utility is the shared code normalization boundary for visual audits.
/**
 * Normalizes rendered code before comparing it with its Markdown or Portable Text source.
 *
 * @param val - Code text from the source model or rendered viewer.
 *
 * @return Text with CR/CRLF converted to LF, trailing horizontal space removed, and final line breaks dropped.
 */
// @terra-test-source docs.tooling.render-audit.normalize
export function normCodeForAudit(val) {
  const lines = String(val ?? '')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .split('\n')
    .map(
      // @terra-test-source docs.tooling.render-audit.trim-line
      (l) => l.replace(/[\t ]+$/, ''),
    );
  while (lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}
