/**
 * tests/scripts/reporting.mjs
 * Merge unit and browser results into stable repository test evidence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createHash } from 'node:crypto';
import { writeSlideshow } from '@terra-symposium/reporting/slideshow';
import { writeSpreadsheet } from '@terra-symposium/reporting/spreadsheet';

const STATUSES = new Set(['passed', 'failed', 'timedOut', 'skipped', 'interrupted']);
const DATED_REPORT_BUNDLE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u;

/**
 * Migrates saved results from modality-first paths to their owning domains.
 *
 * @param file Previously recorded repository-relative test path.
 * @return Current repository-relative test path.
 */
const currentTestFile = (file) => {
  const normalized = String(file || '').replaceAll('\\', '/');
  const moves = [
    ['tests/browser/components/terra/editor/docs/', 'tests/authoring/browser/docs/'],
    ['tests/browser/workspace/', 'tests/workspace/browser/'],
    ['tests/browser/site/', 'tests/site/browser/'],
    ['tests/browser/datatable/', 'tests/datatable/browser/'],
    [
      'tests/browser/markdown-rendering.spec.ts',
      'tests/authoring/browser/markdown-rendering.spec.ts',
    ],
    ['tests/browser/visual.spec.ts', 'tests/workspace/browser/visual.spec.ts'],
    ['tests/package/datatable.test.mjs', 'tests/datatable/unit/datatable.test.mjs'],
  ];
  for (const [oldPath, newPath] of moves) {
    if (normalized === oldPath || normalized.startsWith(oldPath))
      return `${newPath}${normalized.slice(oldPath.length)}`;
  }
  return normalized;
};

const repoTestFile = (file) => {
  const normalized = String(file || '').replaceAll('\\', '/');
  if (normalized.startsWith('tests/')) return currentTestFile(normalized);
  const testRoot = normalized.lastIndexOf('/tests/');
  if (testRoot >= 0) return currentTestFile(normalized.slice(testRoot + 1));
  return currentTestFile(path.posix.join('tests', normalized));
};

/**
 * Builds the stable key used to update one result without replacing unrelated cases.
 *
 * @param result Test result to identify.
 *
 * @return Stable serialized identity.
 */
const identity = (result) =>
  JSON.stringify([
    result.domain || '',
    result.file,
    result.project,
    result.groups,
    result.title,
    result.viewport,
  ]);

/**
 * Decodes the XML entities emitted in JUnit attributes.
 *
 * @param value XML attribute value.
 *
 * @return Decoded attribute value.
 */
const decodeXml = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Parses the attributes from one JUnit XML element.
 *
 * @param source JUnit element text.
 *
 * @return Parsed attribute map.
 */
const attrs = (source) =>
  Object.fromEntries(
    [...source.matchAll(/([\w:-]+)="([\s\S]*?)"/g)].map((match) => [match[1], decodeXml(match[2])]),
  );

/**
 * Maps a test file to its product or package domain.
 *
 * @param file Repository-relative or runner-relative test path.
 * @param suite Runner project name used as a fallback.
 *
 * @return Owning product or package domain.
 */
const domainFor = (file, suite) => {
  const rel = file.replaceAll('\\', '/');
  if (rel.includes('/packages/skills/tests/')) return 'skills';
  const testRoot = rel.startsWith('tests/') ? 0 : rel.indexOf('/tests/') + 1;
  if (testRoot >= 0) {
    const parts = rel.slice(testRoot + 6).split('/');
    if (parts[0] === 'browser') {
      if (
        parts[1] === 'components' &&
        parts[2] === 'terra' &&
        parts[3] === 'editor' &&
        parts[4] === 'docs'
      )
        return 'authoring';
      if (parts.length > 2) return parts[1];
      const base = parts[1] || '';
      if (/markdown|blocks|tabs|quiz|registry/.test(base)) return 'authoring';
      if (/workspace|tree|navigation|static-source|visual/.test(base)) return 'workspace';
      return 'browser';
    }
    if (parts.length > 1) return parts[0];
    const fileName = parts[0];
    if (fileName === 'datatable.test.mjs') return 'datatable';
    if (
      /^(authoring-roundtrip|blocks|docs-sanitize|markdown|public-api|quiz)\.test\.mjs$/.test(
        fileName,
      )
    )
      return 'authoring';
    if (/^(workspace|local-workspace-routing|nested-error-boundary)\.test\.mjs$/.test(fileName))
      return 'workspace';
    if (
      /^(astro-config|astro-config-runtime|local-markdown|site-base-build|site-routes|styles)\.test\.mjs$/.test(
        fileName,
      )
    )
      return 'site';
    if (/^(cli)\.test\.mjs$/.test(fileName)) return 'cli';
    if (/^(docs-block-fixtures|render-audit-utils|reporting)\.test\.mjs$/.test(fileName))
      return 'tooling';
  }
  if (rel.startsWith('components/terra/editor/docs/')) return 'authoring';
  if (rel.startsWith('workspace/')) return 'workspace';
  if (/^(markdown-rendering|visual)\.spec\.ts$/.test(path.posix.basename(rel)))
    return path.posix.basename(rel).startsWith('markdown') ? 'authoring' : 'workspace';
  return suite || 'unit';
};

/**
 * Normalizes result fields and paths before storing them.
 *
 * @param source Raw test result.
 * @return Normalized test result.
 */
const norm = (source) => {
  const result = { ...source };
  const rawFile = String(result.file || 'unknown').replaceAll('\\', '/');
  result.file = rawFile === 'unknown' ? rawFile : repoTestFile(rawFile);
  result.domain ||= domainFor(result.file, result.project || '');
  const group = String(result.groups || '').trim();
  result.groups = group.startsWith(result.domain)
    ? group
    : [result.domain, group].filter(Boolean).join(' › ');
  result.project ||= 'unit';
  result.viewport ||= 'unit';
  result.viewportSize ||= 'N/A';
  result.visual ||= 'No visual surface';
  result.screenshot ||= '';
  result.error ||= '';
  result.terminalErrors ||= '';
  result.browserErrors ||= '';
  result.retry = Number(result.retry || 0);
  result.duration = Number(result.duration || 0);
  if (!STATUSES.has(result.status)) result.status = 'failed';
  return result;
};

/**
 * Copies a result screenshot into the canonical evidence directory.
 *
 * @param result Result whose screenshot should be copied.
 * @return Result with its canonical screenshot path.
 */
const copyScreenshot = async (result, root) => {
  if (!result.screenshot) return result;
  const source = path.resolve(root, result.screenshot);
  try {
    await fs.access(source);
  } catch {
    return {
      ...result,
      screenshot: '',
      error: [result.error, `Screenshot missing: ${source}`].filter(Boolean).join('\n'),
    };
  }
  const dir = path.join(root, 'tests/results/images');
  await fs.mkdir(dir, { recursive: true });
  const target = path.join(
    dir,
    `${createHash('sha256').update(identity(result)).digest('hex')}${path.extname(source) || '.png'}`,
  );
  const temp = `${target}.${process.pid}.tmp`;
  await fs.copyFile(source, temp);
  await fs.rename(temp, target);
  return { ...result, screenshot: target };
};

/**
 * Removes reporter-owned screenshot files that no current result references.
 *
 * @param root Repository root.
 * @param results Current canonical result rows.
 */
export const pruneUnreferencedScreenshots = async (root, results) => {
  const directory = path.join(root, 'tests/results/images');
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  const referenced = new Set(
    results
      .map((result) => result.screenshot)
      .filter(Boolean)
      .map((screenshot) => path.resolve(root, screenshot)),
  );
  for (const entry of entries) {
    if (!entry.isFile() || !/^[a-f0-9]{64}\.(?:png|jpe?g|webp)$/iu.test(entry.name)) continue;
    const screenshot = path.join(directory, entry.name);
    if (referenced.has(screenshot)) continue;
    await fs.rm(screenshot, { force: true });
    await fs.rm(path.join(directory, `${path.parse(entry.name).name}.json`), { force: true });
  }
};

/**
 * Upserts results and atomically writes the JSON, workbook, and screenshot deck.
 *
 * @param root Repository root.
 * @param next New results to upsert.
 * @param diagnostics Diagnostics from the currently imported run. This is current-state data, not history.
 * @param remove Predicate for stale records to discard.
 */
const writeCanonical = async (root, next, diagnostics = [], remove = () => false, unitFiles) => {
  const out = path.join(root, 'tests/results');
  await fs.mkdir(out, { recursive: true });
  const statePath = path.join(out, 'run.json');
  let previous = { results: [], featureFiles: [], projects: [], runDiagnostics: [] };
  try {
    previous = JSON.parse(await fs.readFile(statePath, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  previous = {
    ...previous,
    featureFiles: (previous.featureFiles || []).map(currentTestFile),
    projects: (previous.projects || []).map((project) => ({
      ...project,
      configuredFiles: (project.configuredFiles || []).map(currentTestFile),
    })),
    results: (previous.results || []).map((item) => {
      const file = currentTestFile(item.file);
      return file === item.file ? item : { ...item, file, domain: domainFor(file, item.project) };
    }),
  };
  const merged = new Map(
    (previous.results || []).filter((item) => !remove(item)).map((item) => [identity(item), item]),
  );
  for (const value of next) {
    const normalized = norm(value);
    for (const [key, old] of merged) {
      if (
        old.file === normalized.file &&
        old.project === normalized.project &&
        old.title === normalized.title &&
        old.viewport === normalized.viewport
      )
        merged.delete(key);
    }
    merged.set(identity(normalized), await copyScreenshot(normalized, root));
  }
  const results = [...merged.values()].sort((a, b) => identity(a).localeCompare(identity(b)));
  const projectFiles = new Map();
  for (const item of previous.projects || [])
    projectFiles.set(item.name, new Set(item.configuredFiles || []));
  for (const result of next) {
    const normalized = norm(result);
    const files = projectFiles.get(normalized.project) || new Set();
    files.add(normalized.file);
    projectFiles.set(normalized.project, files);
  }
  if (unitFiles) {
    for (const name of ['docs-unit', 'skills-unit']) {
      const files = projectFiles.get(name);
      if (files) projectFiles.set(name, new Set([...files].filter((file) => unitFiles.has(file))));
    }
  }
  const report = {
    featureFiles: [
      ...new Set([
        ...(previous.featureFiles || []).filter(
          (file) =>
            !unitFiles ||
            !/^(?:tests|packages\/skills\/tests)\/.*\.test\.mjs$/u.test(file) ||
            unitFiles.has(file),
        ),
        ...[...projectFiles.values()].flatMap((files) => [...files]),
        ...results.map((result) => result.file),
      ]),
    ].sort(),
    projects: [...projectFiles].map(([name, files]) => ({
      name,
      configuredFiles: [...files].sort(),
    })),
    results,
    runDiagnostics: [...new Set(diagnostics)],
  };
  const spreadsheet = path.join(out, 'report.xlsx');
  const slideshow = path.join(out, 'report.pptx');
  const tempSpreadsheet = `${spreadsheet}.${process.pid}.tmp.xlsx`;
  const tempSlideshow = `${slideshow}.${process.pid}.tmp.pptx`;
  const tempState = `${statePath}.${process.pid}.tmp`;
  try {
    // The shared reporter creates one sheet for every `file`. Keep source files
    // in the row's Groups cell while collapsing the workbook's sheet key to the
    // owning product domain. run.json remains the lossless source of file paths.
    const domains = [...new Set(report.results.map((result) => result.domain))].sort();
    const workbookReport = {
      ...report,
      featureFiles: domains,
      results: report.results.map((result) => ({
        ...result,
        file: result.domain,
        groups: [result.file, result.groups].filter(Boolean).join(' › '),
      })),
    };
    await writeSpreadsheet(tempSpreadsheet, workbookReport);
    const visualResults = results.filter((result) => result.screenshot);
    if (visualResults.length) await writeSlideshow(tempSlideshow, visualResults);
    await fs.writeFile(tempState, JSON.stringify(report, null, 2));
    await fs.rename(tempSpreadsheet, spreadsheet);
    if (visualResults.length) await fs.rename(tempSlideshow, slideshow);
    await fs.rename(tempState, statePath);
  } finally {
    await Promise.all(
      [tempSpreadsheet, tempSlideshow, tempState].map((file) => fs.rm(file, { force: true })),
    );
  }
  await pruneUnreferencedScreenshots(root, results);
};

/**
 * Imports a shared reporter run into the canonical evidence store.
 *
 * @param runFile Shared reporter JSON path.
 * @return Number of imported results.
 */
export const mergeReporterRun = async (runFile, root = process.cwd()) => {
  const run = JSON.parse(await fs.readFile(runFile, 'utf8'));
  const incoming = (run.results || []).map((result) => ({
    ...result,
    screenshot: result.screenshot
      ? path.isAbsolute(result.screenshot)
        ? result.screenshot
        : path.resolve(root, result.screenshot)
      : '',
  }));
  await writeCanonical(root, incoming, run.runDiagnostics || []);
  return incoming.length;
};

/**
 * Imports Playwright JSON results and maps browser files to owning domains.
 *
 * @param reportFile Playwright JSON report path.
 * @param root Repository root.
 * @param reconcileLegacyDomains Drop legacy rows assigned to the generic browser domain.
 *
 * @return Number of imported results.
 */
export const mergePlaywrightJson = async (
  reportFile,
  root = process.cwd(),
  reconcileLegacyDomains = false,
  { reconcileFiles = false } = {},
) => {
  const report = JSON.parse(await fs.readFile(reportFile, 'utf8'));
  const incoming = [];
  const visit = (suite, parents = []) => {
    const titles = suite.title ? [...parents, suite.title] : parents;
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        const results = test.results || [];
        const attempt = results.at(-1) || {};
        const viewport = String(test.projectName || '').match(/-(mobile|md|xl)$/)?.[1] || 'browser';
        const attachment = [...(attempt.attachments || [])]
          .reverse()
          .find((item) => String(item.contentType || '').startsWith('image/') && item.path);
        const rawStatus =
          test.status === 'unexpected'
            ? 'failed'
            : test.status === 'skipped'
              ? 'skipped'
              : attempt.status;
        const rawFile =
          spec.file || spec.location?.file || suite.file || suite.location?.file || 'unknown';
        const file = repoTestFile(rawFile);
        incoming.push({
          browserErrors: '',
          domain: domainFor(file, 'browser'),
          duration: Number(attempt.duration || 0),
          error: (attempt.errors || [])
            .map((err) => err.message || err.stack || '')
            .filter(Boolean)
            .join('\n'),
          file,
          groups: titles.filter(Boolean).join(' › '),
          project: test.projectName || 'browser',
          retry: Math.max(0, results.length - 1),
          screenshot: attachment?.path || '',
          status:
            rawStatus === 'timedOut'
              ? 'timedOut'
              : STATUSES.has(rawStatus)
                ? rawStatus
                : 'interrupted',
          terminalErrors: '',
          title: spec.title || 'Untitled browser test',
          visual: attachment ? 'Screenshot' : 'No visual surface',
          viewport,
          viewportSize: viewport,
        });
      }
    }
    for (const child of suite.suites || []) visit(child, titles);
  };
  for (const suite of report.suites || []) visit(suite);
  const updatedScopes = new Set(
    incoming.map((item) => `${item.file}\0${item.project}\0${item.viewport}`),
  );
  await writeCanonical(
    root,
    incoming,
    [],
    (item) =>
      (reconcileLegacyDomains && item.domain === 'browser') ||
      (reconcileFiles && updatedScopes.has(`${item.file}\0${item.project}\0${item.viewport}`)),
  );
  return incoming.length;
};

/**
 * Converts JUnit test cases into canonical unit results and merges them.
 *
 * @param files JUnit XML input files.
 * @param root Repository root.
 * @param diagnostics Diagnostics to include in the report.
 *
 * @return Number of imported results.
 */
export const mergeJUnitFiles = async (
  files,
  root = process.cwd(),
  diagnostics = [],
  { reconcileFiles = false } = {},
) => {
  const incoming = [];
  for (const file of files) {
    const xml = await fs.readFile(file, 'utf8');
    for (const match of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
      const attributes = attrs(match[1]);
      const body = match[2] || '';
      const failed = /<(failure|error)\b/.test(body);
      const fileName = repoTestFile(attributes.file || path.relative(root, file));
      incoming.push({
        browserErrors: '',
        domain: domainFor(fileName, 'unit'),
        duration: Number(attributes.time || 0) * 1000,
        error: failed
          ? decodeXml(
              body
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim(),
            )
          : '',
        file: fileName,
        groups: domainFor(fileName, 'unit'),
        project: fileName.includes(`${path.sep}packages${path.sep}skills${path.sep}`)
          ? 'skills-unit'
          : 'docs-unit',
        retry: 0,
        screenshot: '',
        status: failed ? 'failed' : /<skipped\b/.test(body) ? 'skipped' : 'passed',
        terminalErrors: '',
        title: attributes.name || 'Unnamed test',
        visual: 'No visual surface',
        viewport: 'unit',
        viewportSize: 'N/A',
      });
    }
  }
  // hygiene-ignore single-use -- Precompute the executed-file set once for the stale-row predicate.
  const updatedUnitFiles = new Set(
    incoming
      .filter((item) => item.project === 'docs-unit' || item.project === 'skills-unit')
      .map((item) => norm(item).file),
  );
  const unitFiles = new Set();
  const visit = async (directory) => {
    let entries;
    try {
      entries = await fs.readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (entry.isFile() && /^.+\.test\.mjs$/u.test(entry.name))
        unitFiles.add(path.relative(root, absolute).replaceAll('\\', '/'));
    }
  };
  await visit(path.join(root, 'tests'));
  await visit(path.join(root, 'packages/skills/tests'));
  await writeCanonical(
    root,
    incoming,
    diagnostics,
    (item) =>
      reconcileFiles &&
      (item.project === 'docs-unit' || item.project === 'skills-unit') &&
      (updatedUnitFiles.has(item.file) || !unitFiles.has(item.file)),
    unitFiles,
  );
  return incoming.length;
};

/**
 * Merges timestamped reporter runs created since the supplied start time.
 *
 * @param root Repository root.
 * @param startedAt Earliest accepted run creation time.
 *
 * @return Number of merged reporter runs.
 */
export const mergeNewReporterRuns = async (root, startedAt) => {
  const resultsRoot = path.join(root, 'tests/results');
  const entries = await fs.readdir(resultsRoot, { withFileTypes: true });
  const runFiles = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d{4}-\d\d-\d\dT/.test(entry.name)) continue;
    const runFile = path.join(resultsRoot, entry.name, 'run.json');
    try {
      if ((await fs.stat(runFile)).mtimeMs >= startedAt) runFiles.push(runFile);
    } catch {
      // A reporter may fail before it has written its run state.
    }
  }
  for (const file of runFiles.sort()) {
    await mergeReporterRun(file, root);
    const dir = path.dirname(file);
    await Promise.all(
      ['report.xlsx', 'report.pptx'].map((name) => fs.rm(path.join(dir, name), { force: true })),
    );
  }
  return runFiles.length;
};

/**
 * Removes legacy timestamped reporter bundles from the canonical result root.
 * Only exact timestamp directories containing a generated workbook or deck are removed.
 *
 * @param resultsRoot Canonical `tests/results` path.
 *
 * @return Number of obsolete report directories removed.
 */
export const pruneDatedReportBundles = async (resultsRoot) => {
  let entries;
  try {
    entries = await fs.readdir(resultsRoot, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !DATED_REPORT_BUNDLE.test(entry.name)) continue;
    const directory = path.join(resultsRoot, entry.name);
    const hasReport = await Promise.all(
      ['report.xlsx', 'report.pptx'].map(async (name) => {
        try {
          await fs.access(path.join(directory, name));
          return true;
        } catch {
          return false;
        }
      }),
    );
    if (!hasReport.some(Boolean)) continue;
    await fs.rm(directory, { recursive: true, force: true });
    removed++;
  }
  return removed;
};
