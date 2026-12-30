/**
 * tests/authoring/browser/docs/embed.spec.ts
 * Verifies embedded media and PDF network responses in real Docs surfaces.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';
import { openEditor } from '../../../harnesses/editor-support.js';

// TYPES
import type { Content } from '../../../harnesses/editor-support.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.authoring.editor.renderer.embed
test(
  'embed.spec: Render title and size without remote requests',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'Rich-block interactions use the standard desktop editor layout.' } } as const,
  async ({ page: p }) => {
    await openEditor(p, [{ _key: 'embed-under-test', _type: 'embed', src: 'about:blank', title: 'Local example', width: '320px', height: '180px' }] satisfies Content);
    const frame = p.getByTitle('Local example');
    await expect(frame).toHaveAttribute('src', 'about:blank');
    await expect(frame).toHaveCSS('width', '320px');
    await expect(frame).toHaveCSS('height', '180px');
  },
);

// @terra-test-id docs.authoring.editor.renderer.embed-pdf
test(
  'embed.spec: Render a PDF inline at its declared size',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'The embedded PDF viewer needs enough vertical space to show its page.' } } as const,
  async ({ page: p }) => {
    await p.route('**/files/checklist.pdf', (route) => route.fulfill({ body: createPdfFixture(), contentType: 'application/pdf' }));
    // hygiene-ignore single-use -- Register the response listener before navigation or interaction so a fast response cannot be missed.
    const response = p.waitForResponse((item) => item.url().endsWith('/files/checklist.pdf'));
    await openEditor(p, [{ _key: 'pdf-embed-under-test', _type: 'embed', src: '/files/checklist.pdf', title: 'Checklist PDF', width: '100%', height: '720px' }] satisfies Content);

    const frame = p.getByTitle('Checklist PDF');
    await expect(frame).toBeVisible();
    expect(Number.parseFloat(await frame.evaluate((item) => getComputedStyle(item).width))).toBeGreaterThan(600);
    await expect(frame).toHaveCSS('height', '720px');
    expect((await response).headers()['content-type']).toContain('application/pdf');
  },
);

// @terra-test-id docs.authoring.mdx.embed.pdf
test(
  'embed.spec: Render a PDF viewer without a sandboxed frame',
  { tag: '@viewport:xl', annotation: { type: 'viewport-reason', description: 'The native PDF viewer needs a wide, tall frame to expose the page and controls.' } } as const,
  async ({ page: p }) => {
    await p.route('**/files/checklist.pdf', (route) => route.fulfill({ body: createPdfFixture(), contentType: 'application/pdf' }));
    // hygiene-ignore single-use -- Register the response listener before navigation or interaction so a fast response cannot be missed.
    const response = p.waitForResponse((item) => item.url().endsWith('/files/checklist.pdf'));
    await p.goto('/mdx-embed-harness/');

    const frame = p.getByTitle('Checklist PDF');
    await expect(frame).toBeVisible();
    await expect(frame).not.toHaveAttribute('sandbox');
    await expect(frame).toHaveCSS('height', '720px');
    expect((await response).headers()['content-type']).toContain('application/pdf');
  },
);

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Creates a minimal one-page PDF with a known label for local embed tests.
 *
 * @returns A valid PDF byte buffer served without remote requests.
 */
function createPdfFixture(): Buffer {
  const stream = 'BT /F1 24 Tf 72 720 Td (Checklist PDF loaded) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  // hygiene-ignore single-use -- Record the PDF byte offset before the compound append writes the cross-reference table.
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
}
