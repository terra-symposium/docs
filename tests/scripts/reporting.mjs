/**
 * tests/scripts/reporting.mjs
 * Merge unit and browser results into stable repository test evidence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { writeSlideshow } from '@terra-symposium/reporting/slideshow';
import { writeSpreadsheet } from '@terra-symposium/reporting/spreadsheet';
import { baseVisualProjectName, projectViewportName, viewportSizeLabel } from '@terra-symposium/reporting/viewports';
import { gradeLoadMeasurement, loadTestId, readLoadTestingCfg, validLoadBudgetOverride } from '@terra-symposium/reporting/load-testing';
import { stripAnsi } from '@terra-symposium/reporting/playwright';

const STATUSES = new Set(['passed', 'failed', 'timedOut', 'skipped', 'interrupted']);
const DATED_REPORT_BUNDLE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u;
const REPORT_STATE_SHEET = '_terra_state';
const ExcelJS = createRequire(createRequire(import.meta.url).resolve('@terra-symposium/reporting'))('exceljs');

/**
 * Reads the keyed merge state embedded in the canonical report workbook.
 *
 * @param file Workbook path.
 *
 * @return Report state, or an empty state when the workbook has no embedded ledger.
 */
export const readReportState = async (file) => {
  try {
    await fs.access(file);
  } catch (err) {
    if (err.code === 'ENOENT') return { results: [], featureFiles: [], projects: [], runDiagnostics: [] };
    throw err;
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.getWorksheet(REPORT_STATE_SHEET);
  if (!sheet) return { results: [], featureFiles: [], projects: [], runDiagnostics: [] };
  const chunks = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) chunks.push(String(row.getCell(1).value ?? ''));
  });
  if (!chunks.length) return { results: [], featureFiles: [], projects: [], runDiagnostics: [] };
  return JSON.parse(chunks.join(''));
};

/**
 * Migrates saved results from modality-first paths to their owning domains.
 *
 * @param file Previously recorded repository-relative test path.
 *
 * @return Current repository-relative test path.
 */
const currTestFile = (file) => {
  const normPath = String(file || '').replaceAll('\\', '/');
  const moves = [
    ['tests/browser/components/terra/editor/docs/', 'tests/authoring/browser/docs/'],
    ['tests/browser/workspace/', 'tests/workspace/browser/'],
    ['tests/browser/site/', 'tests/site/browser/'],
    ['tests/browser/datatable/', 'tests/datatable/browser/'],
    ['tests/browser/markdown-rendering.spec.ts', 'tests/authoring/browser/markdown-rendering.spec.ts'],
    ['tests/browser/visual.spec.ts', 'tests/workspace/browser/visual.spec.ts'],
    ['tests/package/datatable.test.mjs', 'tests/datatable/unit/datatable.test.mjs'],
  ];
  for (const [oldPath, newPath] of moves) {
    if (normPath === oldPath || normPath.startsWith(oldPath)) return `${newPath}${normPath.slice(oldPath.length)}`;
  }
  return normPath;
};

/**
 * Resolves a runner-supplied file path to the repository test path.
 * @param file Runner path.
 * @return Normalized repository-relative test path.
 */
const repoTestFile = (file) => {
  const normPath = String(file || '').replaceAll('\\', '/');
  if (normPath.startsWith('tests/')) return currTestFile(normPath);
  const testRoot = normPath.lastIndexOf('/tests/');
  if (testRoot >= 0) return currTestFile(normPath.slice(testRoot + 1));
  return currTestFile(path.posix.join('tests', normPath));
};

/**
 * Builds the stable key used to update one result without replacing unrelated cases.
 *
 * @param result Test result to identify.
 *
 * @return Stable serialized identity.
 */
const identity = (result) => JSON.stringify([result.domain || '', result.file, result.project, result.groups, result.title, result.viewport]);

/**
 * Decodes the XML entities emitted in JUnit attributes.
 *
 * @param val XML attribute value.
 *
 * @return Decoded attribute value.
 */
const decodeXml = (val) =>
  val
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Parses the attributes from one JUnit XML element.
 *
 * @param src JUnit element text.
 *
 * @return Parsed attribute map.
 */
const attrs = (src) => Object.fromEntries([...src.matchAll(/([\w:-]+)="([\s\S]*?)"/g)].map((match) => [match[1], decodeXml(match[2])]));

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
      if (parts[1] === 'components' && parts[2] === 'terra' && parts[3] === 'editor' && parts[4] === 'docs') return 'authoring';
      if (parts.length > 2) return parts[1];
      const base = parts[1] || '';
      if (/markdown|blocks|tabs|quiz|registry/.test(base)) return 'authoring';
      if (/workspace|tree|navigation|static-source|visual/.test(base)) return 'workspace';
      return 'browser';
    }
    if (parts.length > 1) return parts[0];
    const fileName = parts[0];
    if (fileName === 'datatable.test.mjs') return 'datatable';
    if (/^(authoring-roundtrip|blocks|docs-sanitize|markdown|public-api|quiz)\.test\.mjs$/.test(fileName)) return 'authoring';
    if (/^(workspace|local-workspace-routing|nested-error-boundary)\.test\.mjs$/.test(fileName)) return 'workspace';
    if (/^(astro-config|astro-config-runtime|local-markdown|site-base-build|site-routes|styles)\.test\.mjs$/.test(fileName)) return 'site';
    if (/^(cli)\.test\.mjs$/.test(fileName)) return 'cli';
    if (/^(docs-block-fixtures|render-audit-utils|reporting)\.test\.mjs$/.test(fileName)) return 'tooling';
  }
  if (rel.startsWith('components/terra/editor/docs/')) return 'authoring';
  if (rel.startsWith('workspace/')) return 'workspace';
  if (/^(markdown-rendering|visual)\.spec\.ts$/.test(path.posix.basename(rel))) return path.posix.basename(rel).startsWith('markdown') ? 'authoring' : 'workspace';
  return suite || 'unit';
};

/**
 * Resolves Playwright project suffixes through the same responsive catalog as the native reporter.
 * A previously normalized project retains its recorded viewport.
 *
 * @param project Raw Playwright project or existing canonical project.
 * @param prev Previously recorded viewport, when migrating saved results.
 *
 * @return Base browser project and its canonical viewport identity.
 */
const browserIdentity = (project, prev) => {
  const name = String(project || 'browser');
  const base = baseVisualProjectName(name);
  const viewport = base !== name || !prev || prev === 'browser' ? projectViewportName(name) : projectViewportName(`viewport-${prev}`);
  return { project: base, viewport, viewportSize: viewportSizeLabel(viewport) };
};

/**
 * Applies the native reporter's redaction rules to newly imported evidence labels.
 *
 * @param val Evidence text.
 * @param root Repository root.
 *
 * @return Redacted evidence text.
 */
const evidenceText = (val, root) => {
  let text = Array.from(stripAnsi(String(val ?? '')))
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code === 9 || code === 10 || code === 13 || (code > 31 && code !== 0xfffe && code !== 0xffff);
    })
    .join('')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted email]')
    .replace(/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi, '[redacted id]');
  for (const [name, secret] of Object.entries(process.env)) {
    if (secret && /(?:secret|token|password|credential|private.?key|api.?key|publishable.?key|service[_-]?role.?key)/i.test(name)) text = text.replaceAll(secret, '[redacted secret]');
  }
  return text.replaceAll(root, '[workspace]');
};

/**
 * Grades the actual native samples separately from whole-test workflow duration.
 *
 * @param attempt Completed Playwright attempt.
 * @param cfg Shared load timing configuration.
 * @param id Native test budget identity.
 * @param root Repository root for relative attachment paths.
 *
 * @return Native load-measurement fields; absent when timing is disabled.
 */
const timingFields = async (attempt, cfg, id, root) => {
  if (!cfg.enabled) return {};
  const attached = (attempt.attachments || []).find((item) => item.name === 'load-testing' && item.contentType === 'application/json');
  const raw = attached
    ? JSON.parse(attached.body ? Buffer.from(attached.body, 'base64').toString('utf8') : attached.path ? await fs.readFile(path.resolve(root, attached.path), 'utf8') : '')
    : { measurements: [] };
  if (!Array.isArray(raw?.measurements)) throw new Error(`Invalid native load attachment for ${id}`);
  const testBudget = raw.testBudget ? validLoadBudgetOverride(raw.testBudget) : undefined;
  return {
    loadTestId: id,
    loadMeasurements: [
      gradeLoadMeasurement({ name: 'test duration', kind: 'test', durationMs: Number(attempt.duration || 0), ...(testBudget ? { budget: testBudget } : {}) }, cfg, id),
      ...raw.measurements.map((item) => {
        if (
          !item ||
          typeof item.name !== 'string' ||
          !item.name.trim() ||
          !['page', 'operation'].includes(item.kind) ||
          typeof item.durationMs !== 'number' ||
          !Number.isFinite(item.durationMs) ||
          item.durationMs < 0
        )
          throw new Error(`Invalid native load measurement for ${id}`);
        const budget = item.budget ? validLoadBudgetOverride(item.budget) : undefined;
        return gradeLoadMeasurement({ name: evidenceText(item.name, root), kind: item.kind, durationMs: item.durationMs, ...(budget ? { budget } : {}) }, cfg, id);
      }),
    ],
  };
};

/**
 * Normalizes result fields and paths before storing them.
 *
 * @param src Raw test result.
 * @return Normalized test result.
 */
const norm = (src) => {
  const result = { ...src };
  const rawFile = String(result.file || 'unknown').replaceAll('\\', '/');
  result.file = rawFile === 'unknown' ? rawFile : repoTestFile(rawFile);
  result.domain ||= domainFor(result.file, result.project || '');
  const group = String(result.groups || '').trim();
  result.groups = group.startsWith(result.domain) ? group : [result.domain, group].filter(Boolean).join(' › ');
  result.project ||= 'unit';
  result.viewport ||= 'unit';
  result.viewportSize ||= 'N/A';
  if (result.viewport !== 'unit') Object.assign(result, browserIdentity(result.project, result.viewport));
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
 * Stores a result screenshot inside the canonical workbook ledger.
 *
 * @param result Result whose screenshot should be copied.
 * @param root Repository root used to resolve the screenshot path.
 * @return Result with embedded screenshot bytes and no persistent file path.
 */
const embedScreenshot = async (result, root) => {
  if (result.screenshotData || !result.screenshot) return { ...result, screenshot: '', screenshotData: result.screenshotData || '' };
  const src = path.resolve(root, result.screenshot);
  try {
    return { ...result, screenshot: '', screenshotData: await fs.readFile(src, 'base64') };
  } catch {
    return {
      ...result,
      screenshot: '',
      screenshotData: '',
      error: [result.error, `Screenshot missing: ${src}`].filter(Boolean).join('\n'),
    };
  }
};

/**
 * Upserts results and atomically writes the workbook and screenshot deck.
 *
 * @param root Repository root.
 * @param next New results to upsert.
 * @param diagnostics Diagnostics from the currently imported run. This is current-state data, not history.
 * @param remove Predicate for stale records to discard.
 * @param unitFiles Optional current canonical unit-file inventory.
 *
 * @return Completion after writing both canonical artifacts.
 */
const writeCanonical = async (root, next, diagnostics = [], remove = () => false, unitFiles) => {
  const out = path.join(root, 'tests/results');
  await fs.mkdir(out, { recursive: true });
  const spreadsheet = path.join(out, 'report.xlsx');
  let prev = await readReportState(spreadsheet);
  prev = {
    ...prev,
    featureFiles: (prev.featureFiles || []).map(currTestFile),
    projects: (prev.projects || []).map((project) => ({
      ...project,
      name: baseVisualProjectName(project.name),
      configuredFiles: (project.configuredFiles || []).map(currTestFile),
    })),
    results: (prev.results || []).map((item) => {
      const file = currTestFile(item.file);
      const migrated = file === item.file ? item : { ...item, file, domain: domainFor(file, item.project) };
      return migrated.viewport === 'unit' ? migrated : { ...migrated, ...browserIdentity(migrated.project, migrated.viewport) };
    }),
  };
  prev.results = await Promise.all(prev.results.map((item) => (item.screenshot && !item.screenshotData ? embedScreenshot(item, root) : { ...item, screenshot: '' })));
  const merged = new Map((prev.results || []).filter((item) => !remove(item)).map((item) => [identity(item), item]));
  for (const val of next) {
    const normResult = norm(val);
    for (const [key, old] of merged) {
      if (old.file === normResult.file && old.project === normResult.project && old.title === normResult.title && old.viewport === normResult.viewport) merged.delete(key);
    }
    merged.set(identity(normResult), await embedScreenshot(normResult, root));
  }
  const results = [...merged.values()].sort((a, b) => identity(a).localeCompare(identity(b)));
  const projectFiles = new Map();
  for (const item of prev.projects || []) {
    const files = projectFiles.get(item.name) || new Set();
    for (const file of item.configuredFiles || []) files.add(file);
    projectFiles.set(item.name, files);
  }
  for (const result of next) {
    const normResult = norm(result);
    const files = projectFiles.get(normResult.project) || new Set();
    files.add(normResult.file);
    projectFiles.set(normResult.project, files);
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
        ...(prev.featureFiles || []).filter((file) => !unitFiles || !/^(?:tests|packages\/skills\/tests)\/.*\.test\.mjs$/u.test(file) || unitFiles.has(file)),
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
  const slideshow = path.join(out, 'report.pptx');
  const tempSpreadsheet = `${spreadsheet}.${process.pid}.tmp.xlsx`;
  const tempSlideshow = `${slideshow}.${process.pid}.tmp.pptx`;
  const staging = path.join(out, '.staging');
  await fs.mkdir(staging, { recursive: true });
  const stagingImgs = await fs.mkdtemp(path.join(staging, 'report-images-'));
  try {
    // The shared reporter creates one sheet for every `file`. Keep source files
    // in the row's Groups cell while collapsing the workbook's sheet key to the
    // owning product domain. The very-hidden workbook sheet retains lossless paths and merge state.
    await writeSpreadsheet(tempSpreadsheet, {
      ...report,
      featureFiles: [...new Set(report.results.map((result) => result.domain))].sort(),
      results: report.results.map((result) => {
        const workbookResult = {
          ...result,
          file: result.domain,
          groups: [result.file, result.groups].filter(Boolean).join(' › '),
        };
        delete workbookResult.screenshotData;
        return workbookResult;
      }),
    });
    const visualResults = [];
    for (const [index, result] of results.entries()) {
      if (!result.screenshotData) continue;
      const screenshot = path.join(stagingImgs, `${index}.png`);
      await fs.writeFile(screenshot, Buffer.from(result.screenshotData, 'base64'));
      visualResults.push({ ...result, screenshot });
    }
    // Embed the original lossless merge state in a hidden worksheet before publishing the workbook.
    {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(tempSpreadsheet);
      const existing = workbook.getWorksheet(REPORT_STATE_SHEET);
      if (existing) workbook.removeWorksheet(existing.id);
      const sheet = workbook.addWorksheet(REPORT_STATE_SHEET);
      sheet.state = 'veryHidden';
      sheet.getCell('A1').value = 'terra-report-state-v1';
      const serialized = JSON.stringify(report);
      let chunk = '';
      for (const character of serialized) {
        if (chunk.length + character.length > 30_000) {
          sheet.addRow([chunk]);
          chunk = '';
        }
        chunk += character;
      }
      if (chunk) sheet.addRow([chunk]);
      await workbook.xlsx.writeFile(tempSpreadsheet);
    }
    await writeSlideshow(tempSlideshow, visualResults);
    await fs.rename(tempSpreadsheet, spreadsheet);
    await fs.rename(tempSlideshow, slideshow);
  } finally {
    await Promise.all([tempSpreadsheet, tempSlideshow, stagingImgs].map((file) => fs.rm(file, { recursive: true, force: true })));
    await fs.rmdir(staging).catch(() => {});
  }
  await fs.rm(path.join(out, 'images'), { recursive: true, force: true });
};

/**
 * Imports Playwright JSON results and maps browser files to owning domains.
 *
 * @param reportFile Playwright JSON report path.
 * @param root Repository root.
 * @param reconcileLegacyDomains Drop legacy rows assigned to the generic browser domain.
 * @param reconcileFiles Replace stale results for each selected browser file scope.
 *
 * @return Number of imported results.
 */
export const mergePlaywrightJson = async (reportFile, root = process.cwd(), reconcileLegacyDomains = false, { reconcileFiles = false } = {}) => {
  const report = JSON.parse(await fs.readFile(reportFile, 'utf8'));
  const incoming = [];
  const cfg = readLoadTestingCfg(
    ['hygiene.json', 'config/hygiene.json', 'quality.json', 'config/quality.json'].map((file) => path.join(root, file)).find(existsSync) ?? path.join(root, 'config/hygiene.json'),
  );
  const visit = async (suite, parents = []) => {
    const titles = suite.title ? [...parents, suite.title] : parents;
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        const results = test.results || [];
        const attempt = results.at(-1) || {};
        // Prefer the native full viewport PNG, including inline JSON attachment bytes.
        const attch =
          (attempt.attachments || []).find((item) => ['visual', 'screenshot'].includes(item.name) && item.contentType === 'image/png' && (item.body || item.path)) ??
          [...(attempt.attachments || [])].reverse().find((item) => String(item.contentType || '').startsWith('image/') && item.path);
        const annotations = attempt.annotations || test.annotations || [];
        const nonVisual = annotations.find((item) => item.type === 'visual-not-applicable');
        const rawStatus = test.status === 'unexpected' ? 'failed' : test.status === 'skipped' ? 'skipped' : attempt.status;
        const file = repoTestFile(spec.file || spec.location?.file || suite.file || suite.location?.file || 'unknown');
        incoming.push({
          browserErrors: '',
          description:
            evidenceText(
              annotations
                .filter((item) => item.type === 'description')
                .map((item) => item.description)
                .filter(Boolean)
                .join('\n'),
              root,
            ) || undefined,
          domain: domainFor(file, 'browser'),
          duration: Number(attempt.duration || 0),
          error: (attempt.errors || [])
            .map((err) => err.message || err.stack || '')
            .filter(Boolean)
            .join('\n'),
          file,
          groups: titles.filter(Boolean).join(' › '),
          ...browserIdentity(test.projectName),
          retry: Math.max(0, results.length - 1),
          screenshot: attch?.body ? '' : attch?.path || '',
          screenshotData: attch?.body || '',
          status: rawStatus === 'timedOut' ? 'timedOut' : STATUSES.has(rawStatus) ? rawStatus : 'interrupted',
          terminalErrors: '',
          title: spec.title || 'Untitled browser test',
          visual: attch ? 'Screenshot' : 'No visual surface',
          ...(nonVisual ? { visualApplicability: 'not-applicable', visualApplicabilityReason: nonVisual.description } : {}),
          ...(await timingFields(
            attempt,
            cfg,
            loadTestId(
              path.resolve(
                report.config?.projects?.find((item) => item.name === test.projectName)?.testDir ?? report.config?.rootDir ?? root,
                spec.file || spec.location?.file || suite.file || suite.location?.file || file,
              ),
              [...titles.slice(1), spec.title],
              cfg.root,
            ),
            root,
          )),
        });
      }
    }
    for (const child of suite.suites || []) await visit(child, titles);
  };
  for (const suite of report.suites || []) await visit(suite);
  // hygiene-ignore single-use -- Build the immutable set before report reconciliation; the predicate is invoked repeatedly for existing rows.
  const updatedScopes = new Set(incoming.map((item) => `${item.file}\0${item.project}\0${item.viewport}`));
  await writeCanonical(root, incoming, [], (item) => (reconcileLegacyDomains && item.domain === 'browser') || (reconcileFiles && updatedScopes.has(`${item.file}\0${item.project}\0${item.viewport}`)));
  return incoming.length;
};

/**
 * Converts JUnit test cases into canonical unit results and merges them.
 *
 * @param files JUnit XML input files.
 * @param root Repository root.
 * @param diagnostics Diagnostics to include in the report.
 * @param reconcileFiles Replace stale rows for executed or removed unit files.
 *
 * @return Number of imported results.
 */
export const mergeJUnitFiles = async (files, root = process.cwd(), diagnostics = [], { reconcileFiles = false } = {}) => {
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
        project: fileName.includes(`${path.sep}packages${path.sep}skills${path.sep}`) ? 'skills-unit' : 'docs-unit',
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
  const updatedUnitFiles = new Set(incoming.filter((item) => item.project === 'docs-unit' || item.project === 'skills-unit').map((item) => norm(item).file));
  const unitFiles = new Set();
  const visit = async (dir) => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw err;
    }
    for (const entry of entries) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (entry.isFile() && /^.+\.test\.mjs$/u.test(entry.name)) unitFiles.add(path.relative(root, absolute).replaceAll('\\', '/'));
    }
  };
  await visit(path.join(root, 'tests'));
  await visit(path.join(root, 'packages/skills/tests'));
  await writeCanonical(
    root,
    incoming,
    diagnostics,
    (item) => reconcileFiles && (item.project === 'docs-unit' || item.project === 'skills-unit') && (updatedUnitFiles.has(item.file) || !unitFiles.has(item.file)),
    unitFiles,
  );
  return incoming.length;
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
  } catch (err) {
    if (err.code === 'ENOENT') return 0;
    throw err;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !DATED_REPORT_BUNDLE.test(entry.name)) continue;
    const dir = path.join(resultsRoot, entry.name);
    if (
      !(
        await Promise.all(
          ['report.xlsx', 'report.pptx'].map(async (name) => {
            try {
              await fs.access(path.join(dir, name));
              return true;
            } catch {
              return false;
            }
          }),
        )
      ).some(Boolean)
    )
      continue;
    await fs.rm(dir, { recursive: true, force: true });
    removed++;
  }
  return removed;
};
