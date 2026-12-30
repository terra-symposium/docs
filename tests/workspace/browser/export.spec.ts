/**
 * tests/workspace/browser/export.spec.ts
 * Checks export format selection, running-state controls, and completion behavior.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Browser harness window with the export completion callback controlled by the test.
 */
type ExportHarnessWindow = Window & { __finishExport?: () => void };

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.export-dialog
// @terra-test-id docs.workspace.export-dialog.filter-fields
// @terra-test-id docs.workspace.export-dialog.filter-change
// @terra-test-id docs.workspace.export-dialog.filter-update
// @terra-test-id docs.workspace.export-dialog.merge-filter
// @terra-test-id docs.workspace.export-dialog.merge-fields
// @terra-test-id docs.workspace.export-dialog.merge-change
// @terra-test-id docs.workspace.export-dialog.merge-update
// @terra-test-id docs.workspace.export-dialog.flatten-change
// @terra-test-id docs.workspace.export-dialog.flatten-update
// @terra-test-id docs.workspace.export-dialog.format-change
// @terra-test-id docs.workspace.export-dialog.format-update
// @terra-test-id docs.workspace.export-dialog.dismiss
// @terra-test-id docs.workspace.export-dialog.render-groups
// @terra-test-id docs.workspace.export-dialog.cancel
// @terra-test-id docs.workspace.export-dialog.start
// @terra-test-id docs.workspace.export-dialog.run
test(
  'workspace export forwards selected formats and locks controls while running',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The dialog transaction is layout-independent and runs at the canonical width.',
    },
  },
  async ({ page }) => {
    await page.goto('/export-harness/');
    await page.getByRole('button', { name: 'Open export' }).click();

    const dialog = page.getByRole('dialog');
    const content = dialog.getByRole('group', { name: 'Include Content' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.evaluate(() => (window as ExportHarnessWindow).__finishExport?.());
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Open export' }).click();
    await expect(dialog).toBeVisible();
    await expect(content.getByRole('checkbox', { name: 'Text' })).toBeChecked();
    const merge = dialog.getByRole('group', { name: 'Merge' });
    await merge.getByRole('checkbox', { name: 'Images' }).check();
    await content.getByRole('checkbox', { name: 'Text' }).uncheck();
    await expect(merge.getByRole('checkbox', { name: 'Text' })).toBeDisabled();
    await content.getByRole('checkbox', { name: 'Text' }).check();
    await content.getByRole('checkbox', { name: 'Images' }).uncheck();
    await expect(merge.getByRole('checkbox', { name: 'Images' })).toBeDisabled();
    await content.getByRole('checkbox', { name: 'PDFs' }).check();
    await merge.getByRole('checkbox', { name: 'PDFs' }).check();
    await dialog.getByRole('checkbox', { name: 'Flatten folder structure' }).check();
    await dialog.getByRole('checkbox', { name: 'Convert Pages to PDF' }).check();
    await dialog.getByRole('button', { name: 'Download ZIP' }).click();

    await expect(dialog).toHaveAttribute('aria-busy', 'true');
    await expect(dialog.getByRole('status')).toContainText('34%');
    await expect(content.getByRole('checkbox', { name: 'PDFs' })).toBeDisabled();
    expect(JSON.parse((await page.getByLabel('Export payload').textContent()) ?? '')).toEqual({
      selectedTarget: {
        paths: ['guide/start.md'],
        rootDir: 'guide',
        filename: 'guide.zip',
        title: 'Guide',
      },
      options: {
        flatten: true,
        format: 'pdf',
        filters: {
          pages: true,
          pdfs: true,
          images: false,
          youtube: true,
          tsdocs: true,
          other: true,
        },
        merges: { pages: false, pdfs: true, images: false, youtube: false, tsdocs: false },
      },
    });

    await page.evaluate(() => (window as ExportHarnessWindow).__finishExport?.());
    await expect(dialog).toHaveCount(0);
  },
);
