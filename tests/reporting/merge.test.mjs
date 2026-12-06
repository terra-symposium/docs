/**
 * tests/reporting/merge.test.mjs
 * Verify stable report updates, domain grouping, and screenshot deck output.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import {
  mergeJUnitFiles,
  mergePlaywrightJson,
  pruneDatedReportBundles,
  readReportState,
} from '../scripts/reporting.mjs';

const fromReporting = createRequire(
  createRequire(import.meta.url).resolve('@terra-symposium/reporting'),
);

/**
 * Reads group labels from the canonical workbook's second column.
 *
 * @param file Workbook path.
 *
 * @return Group label values across workbook sheets.
 */
const workbookGroups = async (file) => {
  const workbook = new (fromReporting('exceljs').Workbook)();
  await workbook.xlsx.readFile(file);
  return workbook.worksheets.flatMap((sheet) =>
    sheet.getColumn(2).values.map((value) => String(value || '')),
  );
};

const readWorkbook = async (file) => {
  const workbook = new (fromReporting('exceljs').Workbook)();
  await workbook.xlsx.readFile(file);
  return workbook;
};

test('workbook groups rows by domain and retains source files through partial updates', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-test-report-'));
  try {
    const input = path.join(root, 'junit.xml');
    const output = path.join(root, 'tests/results');
    await fs.mkdir(path.dirname(input), { recursive: true });
    await fs.writeFile(
      input,
      '<testsuites><testcase name="renderer succeeds" time="0.01" classname="render" file="/repo/tests/authoring/render.test.mjs"/><testcase name="blocks parse" time="0.015" classname="blocks" file="/repo/tests/authoring/blocks.test.mjs"/><testcase name="tree navigates" time="0.02" classname="tree" file="/repo/tests/workspace/tree.test.mjs"><failure message="assertion failed">Expected link</failure></testcase></testsuites>',
    );
    assert.equal(await mergeJUnitFiles([input], root), 3);
    const first = await readReportState(path.join(output, 'report.xlsx'));
    assert.equal(first.results.length, 3);
    assert.ok(
      first.results.some((result) => result.domain === 'authoring' && result.status === 'passed'),
    );
    assert.ok(
      first.results.some((result) => result.domain === 'workspace' && result.status === 'failed'),
    );
    assert.ok((await fs.stat(path.join(output, 'report.xlsx'))).size > 0);
    assert.ok((await fs.stat(path.join(output, 'report.pptx'))).size > 0);
    await assert.rejects(fs.access(path.join(output, 'run.json')));
    const groups = await workbookGroups(path.join(output, 'report.xlsx'));
    assert.ok(groups.some((value) => value.includes('authoring')));
    assert.ok(groups.some((value) => value.includes('workspace')));
    const firstWorkbook = await readWorkbook(path.join(output, 'report.xlsx'));
    assert.equal(firstWorkbook.getWorksheet('_terra_state').state, 'veryHidden');
    assert.equal((await readReportState(path.join(output, 'report.xlsx'))).results.length, 3);
    assert.deepEqual(
      firstWorkbook.worksheets
        .map((sheet) => sheet.name)
        .filter(
          (name) => !['Summary', 'Projects', 'Run diagnostics', '_terra_state'].includes(name),
        ),
      ['authoring', 'workspace'],
    );
    const authoringRows = firstWorkbook.getWorksheet('authoring');
    assert.equal(authoringRows.rowCount, 3);
    assert.ok(
      authoringRows
        .getRows(2, 2)
        .some((row) => String(row.getCell(2).value).includes('tests/authoring/blocks.test.mjs')),
    );
    assert.ok(
      authoringRows
        .getRows(2, 2)
        .some((row) => String(row.getCell(2).value).includes('tests/authoring/render.test.mjs')),
    );
    assert.deepEqual(
      authoringRows.getRows(2, 2).map((row) => row.getCell(3).value),
      ['blocks parse', 'renderer succeeds'],
    );

    await fs.writeFile(
      input,
      '<testsuites><testcase name="renderer succeeds" time="0.03" classname="render" file="/repo/tests/authoring/render.test.mjs"/></testsuites>',
    );
    assert.equal(await mergeJUnitFiles([input], root), 1);
    const second = await readReportState(path.join(output, 'report.xlsx'));
    assert.equal(second.results.length, 3);
    assert.equal(
      second.results.find((result) => result.title === 'renderer succeeds').duration,
      30,
    );
    assert.equal(second.results.find((result) => result.domain === 'workspace').status, 'failed');
    const secondWorkbook = await readWorkbook(path.join(output, 'report.xlsx'));
    assert.deepEqual(
      secondWorkbook.worksheets
        .map((sheet) => sheet.name)
        .filter(
          (name) => !['Summary', 'Projects', 'Run diagnostics', '_terra_state'].includes(name),
        ),
      ['authoring', 'workspace'],
    );
    const updatedAuthoring = secondWorkbook.getWorksheet('authoring');
    assert.equal(updatedAuthoring.rowCount, 3);
    assert.deepEqual(
      updatedAuthoring.getRows(2, 2).map((row) => row.getCell(3).value),
      ['blocks parse', 'renderer succeeds'],
    );
    assert.equal(
      updatedAuthoring.getRows(2, 2)[0].getCell(2).value,
      'tests/authoring/blocks.test.mjs › authoring',
    );
    assert.equal(
      updatedAuthoring.getRows(2, 2)[1].getCell(2).value,
      'tests/authoring/render.test.mjs › authoring',
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('root unit files map to their owning domains', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-public-api-report-'));
  try {
    const input = path.join(root, 'junit.xml');
    await fs.writeFile(
      input,
      '<testsuites><testcase name="package API renders content" file="/repo/tests/package/public-api.test.mjs"/><testcase name="DataTable API normalizes rows" file="/repo/tests/datatable/unit/datatable.test.mjs"/><testcase name="site base routes" file="/repo/tests/site/routes.test.mjs"/><testcase name="built site serves a non-root base" file="/repo/tests/site/base-build.test.mjs"/></testsuites>',
    );
    assert.equal(await mergeJUnitFiles([input], root), 4);
    assert.deepEqual(
      (await readReportState(path.join(root, 'tests/results/report.xlsx'))).results
        .map((result) => result.domain)
        .sort(),
      ['datatable', 'package', 'site', 'site'],
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('complete unit file reruns retire renamed identities from that file', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-unit-reconcile-'));
  try {
    const input = path.join(root, 'junit.xml');
    const stale = '/repo/tests/authoring/render.test.mjs';
    await fs.writeFile(
      input,
      `<testsuites><testcase name="renamed test old" file="${stale}"/><testcase name="renamed test new" file="${stale}"/></testsuites>`,
    );
    await mergeJUnitFiles([input], root);
    await fs.writeFile(
      input,
      `<testsuites><testcase name="renamed test new" file="${stale}"/></testsuites>`,
    );
    assert.equal(await mergeJUnitFiles([input], root, [], { reconcileFiles: true }), 1);
    assert.deepEqual(
      (await readReportState(path.join(root, 'tests/results/report.xlsx'))).results.map(
        (result) => result.title,
      ),
      ['renamed test new'],
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('complete unit runs retire identities and ownership paths from moved test files', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-unit-move-reconcile-'));
  try {
    const input = path.join(root, 'junit.xml');
    const oldFile = 'tests/old-domain/old.test.mjs';
    const newFile = 'tests/new-domain/new.test.mjs';
    await fs.mkdir(path.join(root, 'tests/old-domain'), { recursive: true });
    await fs.writeFile(path.join(root, oldFile), '');
    await fs.writeFile(
      input,
      `<testsuites><testcase name="old case" file="${oldFile}"/></testsuites>`,
    );
    await mergeJUnitFiles([input], root);

    await fs.rm(path.join(root, oldFile));
    await fs.mkdir(path.join(root, 'tests/new-domain'), { recursive: true });
    await fs.writeFile(path.join(root, newFile), '');
    await fs.writeFile(
      input,
      `<testsuites><testcase name="new case" file="${newFile}"/></testsuites>`,
    );
    await mergeJUnitFiles([input], root, [], { reconcileFiles: true });

    const report = await readReportState(path.join(root, 'tests/results/report.xlsx'));
    assert.deepEqual(
      report.results.map((result) => result.file),
      [newFile],
    );
    assert.ok(!report.featureFiles.includes(oldFile));
    assert.ok(
      !report.projects
        .find((project) => project.name === 'docs-unit')
        .configuredFiles.includes(oldFile),
    );
    assert.ok(
      report.projects
        .find((project) => project.name === 'docs-unit')
        .configuredFiles.includes(newFile),
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('dated report cleanup removes only generated bundles from the canonical root', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-dated-reports-'));
  const generated = path.join(root, '2026-12-04T07-22-22-073Z');
  const datedNotes = path.join(root, '2026-12-04T07-22-22-074Z');
  const archive = path.join(root, 'archive');
  try {
    await Promise.all([fs.mkdir(generated), fs.mkdir(datedNotes), fs.mkdir(archive)]);
    await Promise.all([
      fs.writeFile(path.join(generated, 'report.xlsx'), 'workbook'),
      fs.writeFile(path.join(generated, 'images'), 'captured image evidence'),
      fs.writeFile(path.join(datedNotes, 'notes.md'), 'preserve'),
      fs.writeFile(path.join(archive, 'report.pptx'), 'preserve'),
    ]);
    assert.equal(await pruneDatedReportBundles(root), 1);
    assert.equal(
      await fs.access(generated).then(
        () => true,
        () => false,
      ),
      false,
    );
    assert.equal(
      await fs.access(datedNotes).then(
        () => true,
        () => false,
      ),
      true,
    );
    assert.equal(
      await fs.access(archive).then(
        () => true,
        () => false,
      ),
      true,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('browser reporter bundles are configured under temporary staging roots', async () => {
  const local = await fs.readFile(
    new URL('../../config/playwright.config.ts', import.meta.url),
    'utf8',
  );
  const published = await fs.readFile(
    new URL('../../config/playwright.published.config.ts', import.meta.url),
    'utf8',
  );
  assert.match(local, /tests\/results\/\.staging\/local-reporter/u);
  assert.match(published, /tests\/results\/\.staging\/published-reporter/u);
  assert.match(local, /outputRoot:\s*reporterOutputRoot/u);
  assert.match(published, /outputRoot:\s*reporterOutputRoot/u);
  assert.match(local, /tests\/results\/\.staging\/local-screenshots/u);
  assert.match(published, /tests\/results\/\.staging\/published-screenshots/u);
  assert.doesNotMatch(local + published, /tests\/results\/images/u);
  const visual = await fs.readFile(
    new URL('../workspace/browser/visual.spec.ts', import.meta.url),
    'utf8',
  );
  assert.match(visual, /testInfo\.outputDir/u);
  assert.doesNotMatch(visual, /tests\/results\/images/u);
});

test('clean unit imports clear prior run diagnostics and preserve unrelated result identities', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-run-diagnostics-'));
  try {
    const failed = path.join(root, 'failed.xml');
    const clean = path.join(root, 'clean.xml');
    const reportFile = path.join(root, 'tests/results/report.xlsx');
    await fs.writeFile(
      failed,
      '<testsuites><testcase name="earlier case" file="/repo/tests/authoring/earlier.test.mjs"><failure message="failure">old failure</failure></testcase></testsuites>',
    );
    await mergeJUnitFiles([failed], root, ['Docs unit tests exited with 1.']);
    await fs.writeFile(
      clean,
      '<testsuites><testcase name="current case" file="/repo/tests/datatable/unit/datatable.test.mjs"/></testsuites>',
    );

    assert.equal(await mergeJUnitFiles([clean], root), 1);
    const report = await readReportState(reportFile);
    assert.deepEqual(report.runDiagnostics, []);
    assert.deepEqual(report.results.map((result) => result.title).sort(), [
      'current case',
      'earlier case',
    ]);
    assert.equal(report.results.find((result) => result.title === 'earlier case').status, 'failed');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Playwright reports map direct and nested browser specs to product domains', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-browser-report-'));
  try {
    const legacy = path.join(root, 'legacy.xml');
    const screenshot = path.join(root, 'browser.png');
    const input = path.join(root, 'playwright.json');
    const results = path.join(root, 'tests/results');
    await fs.writeFile(
      legacy,
      '<testsuites><testcase name="old browser case" file="/repo/tests/browser/workspace/navigation.spec.ts"/></testsuites>',
    );
    await mergeJUnitFiles([legacy], root);
    await fromReporting('sharp')({
      create: { width: 2, height: 2, channels: 4, background: '#214f77' },
    })
      .png()
      .toFile(screenshot);
    const screenshotBytes = await fs.readFile(screenshot);
    const testcase = (projectName, img = false) => ({
      projectName,
      status: 'expected',
      results: [
        {
          status: 'passed',
          duration: 15,
          retry: 0,
          errors: [],
          attachments: img
            ? [{ name: 'screenshot', contentType: 'image/png', path: screenshot }]
            : [],
        },
      ],
    });
    await fs.writeFile(
      input,
      JSON.stringify({
        suites: [
          {
            title: 'markdown-rendering.spec.ts',
            specs: [
              {
                title: 'published tabs respond',
                file: '/repo/tests/browser/markdown-rendering.spec.ts',
                tests: [testcase('chromium-xl')],
              },
            ],
          },
          {
            title: 'visual.spec.ts',
            specs: [
              {
                title: 'editor fits viewport',
                file: '/repo/tests/browser/visual.spec.ts',
                tests: [testcase('chromium-xl', true)],
              },
            ],
          },
          {
            title: 'accordion.spec.ts',
            suites: [
              {
                title: 'docs',
                specs: [
                  {
                    title: 'accordion edits',
                    file: '/repo/tests/browser/components/terra/editor/docs/accordion.spec.ts',
                    tests: [testcase('chromium-xl')],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    assert.equal(await mergePlaywrightJson(input, root, true), 3);
    const report = await readReportState(path.join(results, 'report.xlsx'));
    assert.deepEqual(report.results.map((result) => result.domain).sort(), [
      'authoring',
      'authoring',
      'workspace',
      'workspace',
    ]);
    assert.deepEqual(report.results.map((result) => result.file).sort(), [
      'tests/authoring/browser/docs/accordion.spec.ts',
      'tests/authoring/browser/markdown-rendering.spec.ts',
      'tests/workspace/browser/navigation.spec.ts',
      'tests/workspace/browser/visual.spec.ts',
    ]);
    assert.equal(report.results.filter((result) => result.screenshotData).length, 1);
    assert.equal(report.results.filter((result) => result.screenshot).length, 0);
    assert.equal(
      Buffer.from(report.results.find((result) => result.screenshotData).screenshotData, 'base64')
        .length,
      screenshotBytes.length,
    );
    assert.ok((await fs.stat(path.join(results, 'report.pptx'))).size > 0);
    assert.deepEqual((await fs.readdir(results)).sort(), ['report.pptx', 'report.xlsx']);
    await assert.rejects(fs.access(path.join(results, 'images')));
    const partial = path.join(root, 'partial.xml');
    await fs.writeFile(
      partial,
      '<testsuites><testcase name="later unit case" file="/repo/tests/authoring/later.test.mjs"/></testsuites>',
    );
    await mergeJUnitFiles([partial], root);
    const merged = await readReportState(path.join(results, 'report.xlsx'));
    assert.equal(merged.results.filter((result) => result.screenshotData).length, 1);
    assert.deepEqual((await fs.readdir(results)).sort(), ['report.pptx', 'report.xlsx']);
    const groups = await workbookGroups(path.join(results, 'report.xlsx'));
    assert.ok(groups.some((value) => value.includes('authoring')));
    assert.ok(groups.some((value) => value.includes('workspace')));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('complete browser file reruns retire renamed test identities in the same project viewport', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-browser-reconcile-'));
  try {
    const input = path.join(root, 'playwright.json');
    const reportFile = 'tests/authoring/browser/markdown-rendering.spec.ts';
    const makeReport = (...titles) => ({
      suites: [
        {
          title: 'markdown-rendering.spec.ts',
          specs: titles.map((title) => ({
            title,
            file: `/repo/${reportFile}`,
            tests: [
              {
                projectName: 'chromium-xl',
                status: 'expected',
                results: [{ status: 'passed', duration: 1, errors: [], attachments: [] }],
              },
            ],
          })),
        },
      ],
    });

    await fs.writeFile(input, JSON.stringify(makeReport('old test title', 'retained sibling')));
    await mergePlaywrightJson(input, root);
    await fs.writeFile(input, JSON.stringify(makeReport('renamed test title', 'retained sibling')));
    await mergePlaywrightJson(input, root, false, { reconcileFiles: true });

    const report = await readReportState(path.join(root, 'tests/results/report.xlsx'));
    assert.deepEqual(report.results.map((result) => result.title).sort(), [
      'renamed test title',
      'retained sibling',
    ]);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
