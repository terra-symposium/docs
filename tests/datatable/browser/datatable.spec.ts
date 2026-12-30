/**
 * tests/datatable/browser/datatable.spec.ts
 * Exercises the public DataTable export through a local fixture route.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { expect, test } from '@playwright/test';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.datatable.record.add-sheet
test('record sheet groups visible fields, applies defaults, edits nested data, and submits the draft', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-harness/');

  await page.getByRole('region', { name: 'Add record fixture' }).getByRole('button', { name: 'Add record' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'New Record' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'General' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'metadata' })).toBeVisible();
  await expect(dialog.getByText('internal', { exact: true })).toHaveCount(0);

  const fields = dialog.getByRole('textbox');
  await expect(fields).toHaveCount(2);
  await expect(fields.nth(0)).toHaveValue('');
  await fields.nth(0).fill('Created record');
  await fields.nth(1).fill('blue');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel('Added payload')).toHaveText('{"_id":"fixture-record","source":"fixture","name":"Created record","enabled":false,"metadata":{"tag":"blue"}}');
});

// @terra-test-id docs.datatable.pager.boundaries
test(
  'public DataTable pager changes pages and disables navigation at both ends',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'A 201-row fixture exercises page selection, ellipses, and both boundaries.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/?pagination=1');

    const rows = page.locator('tbody tr');
    const pager = page.getByRole('navigation', { name: 'pagination' });
    const prev = pager.getByRole('button', { name: 'Go to previous page' });
    const next = pager.getByRole('button', { name: 'Go to next page' });

    await expect(rows).toHaveCount(50);
    await expect(rows.first().getByRole('textbox')).toHaveValue('Record 000');
    await expect(prev).toHaveClass(/pointer-events-none/);
    await expect(pager.getByText('…')).toBeVisible();

    await next.click();
    await expect(rows).toHaveCount(50);
    await expect(rows.first().getByRole('textbox')).toHaveValue('Record 050');

    await pager.getByRole('button', { name: '5', exact: true }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first().getByRole('textbox')).toHaveValue('Record 200');
    await expect(next).toHaveClass(/pointer-events-none/);

    await prev.click();
    await expect(rows).toHaveCount(50);
    await expect(rows.first().getByRole('textbox')).toHaveValue('Record 150');

    await pager.getByRole('button', { name: '1', exact: true }).click();
    await expect(rows.first().getByRole('textbox')).toHaveValue('Record 000');
    await expect(prev).toHaveClass(/pointer-events-none/);
  },
);

// @terra-test-id docs.datatable.component.compose
test(
  'public DataTable renders local records and sorts them from the column menu',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture exercises a table interaction at the canonical desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/');

    const rows = page.locator('tbody tr');
    await expect(page.getByRole('heading', { name: 'DataTable fixture' })).toBeVisible();
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).getByRole('textbox')).toHaveValue('Zebra');
    await expect(rows.nth(1).getByRole('textbox')).toHaveValue('Alpha');

    await page.getByRole('columnheader', { name: 'name' }).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Sort asc' }).click();

    await expect(rows.nth(0).getByRole('textbox')).toHaveValue('Alpha');
    await expect(rows.nth(1).getByRole('textbox')).toHaveValue('Zebra');
  },
);

// @terra-test-id docs.datatable.dialog-cell.open-close
test(
  'public DataTable dialog cell opens with its value and closes through the child callback',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture exercises a dialog cell interaction at the canonical desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Open editor' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Editor value: Ada Lovelace')).toBeVisible();

    await dialog.getByRole('button', { name: 'Save and close' }).click();
    await expect(dialog).toHaveCount(0);
  },
);

// @terra-test-id docs.datatable.toolbar.read-only-config
test(
  'public DataTable toolbar reviews source mappings, schema visibility, and view groups',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture checks the read-only configuration dialog at desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/');

    await page.getByRole('button', { name: 'Config' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Review the table’s saved data interface.')).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Sources' })).toBeVisible();
    await expect(dialog.getByText('Primary records', { exact: true })).toBeVisible();
    await expect(dialog.getByText('remote · primary', { exact: true })).toBeVisible();
    await expect(dialog.getByText('2 records', { exact: true })).toBeVisible();
    await expect(dialog.getByText('upsert by group', { exact: true })).toBeVisible();
    await expect(dialog.getByText('name ← display_name · group ← team')).toBeVisible();

    await expect(dialog.getByRole('heading', { name: 'Schema' })).toBeVisible();
    await expect(dialog.getByText('name', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Visible', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Hidden', { exact: true })).toBeVisible();

    await expect(dialog.getByRole('heading', { name: 'View' })).toBeVisible();
    await expect(dialog.getByText('Visible columns: name, users, permissions')).toBeVisible();
    await expect(dialog.getByText('Main fields')).toBeVisible();
    await expect(dialog.getByText('— name')).toBeVisible();
    await expect(dialog.getByText('All configured fields are shown in the table.')).toHaveCount(0);
  },
);

// @terra-test-id docs.datatable.filter.value-suggestions
test('filter suggests operators and values, then applies the selected query', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-harness/?filter-fixtures=1');
  const filter = page.getByPlaceholder('Filter');

  await filter.focus();
  await expect(page.getByRole('option', { name: 'Sort:', exact: true })).toBeVisible();
  await page.getByRole('heading', { name: 'DataTable fixture' }).click();
  await expect(page.getByRole('option')).toHaveCount(0);

  await filter.fill('name:con');
  await page.getByRole('option', { name: 'contains', exact: true }).click();
  await expect(filter).toHaveValue('name:contains:');

  await filter.fill('name:contains:Al');
  await page.getByRole('option', { name: 'Alpha', exact: true }).click();
  await expect(filter).toHaveValue('name:contains:Alpha');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').getByRole('textbox')).toHaveValue('Alpha');
});

// @terra-test-id docs.datatable.filter.refocus-blur-race
test('filter keeps the suggestion list open after rapid blur and refocus, and closes on a settled blur', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-filter-harness/');
  const filter = page.getByPlaceholder('Filter');
  await filter.focus();
  await expect(page.getByRole('option', { name: 'Sort:', exact: true })).toBeVisible();
  await page.clock.install();

  await filter.blur();
  await filter.focus();
  await page.clock.runFor(250);
  await expect(filter).toBeFocused();
  await expect(page.getByRole('option', { name: 'Sort:', exact: true })).toBeVisible();

  await filter.blur();
  await page.clock.runFor(250);
  await expect(page.getByRole('option')).toHaveCount(0);
});

// @terra-test-id docs.datatable.filter.quoted-values
test('filter quotes phrase suggestions and omits fields already used in the query', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-filter-harness/');
  const filter = page.getByPlaceholder('Filter');

  await filter.fill('name:con');
  await page.getByRole('option', { name: 'contains', exact: true }).click();
  await expect(filter).toHaveValue('name:contains:');

  await filter.fill('name:contains:Ada');
  await page.getByRole('option', { name: 'Ada Lovelace', exact: true }).click();
  await expect(filter).toHaveValue('name:contains:"Ada Lovelace"');
  await expect(page.getByLabel('Filter query')).toHaveText('name:contains:"Ada Lovelace"');

  await filter.fill('name:contains:"Ada Lovelace" AND n');
  await expect(page.getByRole('option', { name: 'name', exact: true })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'nickname', exact: true })).toBeVisible();

  await filter.fill('score:');
  await expect(page.getByRole('option', { name: '> (value)', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: '>= (value)', exact: true })).toBeVisible();

  await filter.fill('active:');
  await expect(page.getByRole('option', { name: 'true', exact: true })).toHaveAttribute('aria-selected', 'true');
  await filter.press('Enter');
  await expect(page.getByLabel('Filter query')).toHaveText('active:true');
});

// @terra-test-id docs.datatable.filter.sort-suggestions
test('filter suggests inline sort direction and commits the sort query', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-filter-harness/');
  const filter = page.getByPlaceholder('Filter');

  await filter.fill('Sort:name:d');
  await page.getByRole('option', { name: 'Sort desc', exact: true }).click();
  await expect(filter).toHaveValue('Sort:name:desc');
  await expect(page.getByLabel('Filter query')).toHaveText('Sort:name:desc');
});

// @terra-test-id docs.datatable.filter.keyboard-selection
test('filter moves the active suggestion with the keyboard and commits it with Enter', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-filter-harness/');
  const filter = page.getByPlaceholder('Filter');

  await filter.fill('score:');
  await filter.press('ArrowDown');

  const activeOpt = page.getByRole('option', { name: '>= (value)', exact: true });
  await expect(activeOpt).toHaveAttribute('aria-selected', 'true');
  const activeId = await filter.getAttribute('aria-activedescendant');
  expect(activeId).toBeTruthy();
  await expect(activeOpt).toHaveAttribute('id', activeId!);

  await filter.press('Enter');
  await expect(filter).toHaveValue('score:>=:');
  await expect(page.getByLabel('Filter query')).toHaveText('score:>=:');
});

// @terra-test-id docs.datatable.save.discard-recovery
// @terra-test-id docs.datatable.save.action-routing
test('save controls restore baseline state on discard and route the configured save payload', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-save-harness/');
  const readOutput = async (label: string) => JSON.parse((await page.getByLabel(label).textContent()) ?? 'null');

  const controls = page.getByTestId('discard-controls');
  await expect(controls.getByRole('button', { name: 'Discard' })).toBeEnabled();
  await expect(controls.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  await controls.getByRole('button', { name: 'Discard' }).click();

  const state = await readOutput('Save state');
  expect(state.hasLocalEdits).toBe(false);
  expect(state.draftData).toEqual([{ _id: 'a', nested: { value: 'baseline draft' } }]);
  expect(state.filter).toBe('name:Alpha');
  expect(state.ui.columns).toEqual({
    order: ['name'],
    sizing: { name: 180 },
    visibility: { name: true },
  });
  expect(state.ui.sort).toEqual([{ id: 'name', desc: true }]);
  expect(state.ui.page).toEqual({ pageIndex: 2, pageSize: 25 });
  expect(state.ui.collapsed).toEqual({ team: true });
  expect(state.interface.sources[0].name).toBe('Primary records');
  expect(state.cache.primary[0].nested.value).toBe('baseline cache');
  const log = await readOutput('Discard log');
  expect(log.currentStore.sources[0].name).toBe('Changed source');
  expect(log.initialStore.sources[0].name).toBe('Primary records');
  expect(log.currentCache.primary[0].nested.value).toBe('changed cache');
  expect(log.initialCache.primary[0].nested.value).toBe('baseline cache');

  await controls.getByRole('button', { name: 'Save', exact: true }).click();
  expect(await readOutput('Saved payload')).toEqual({
    schema: [{ name: 'name', type: 'text' }],
    updates: [{ _id: 'a', name: 'Alpha' }],
    ui: { filter: 'name:Alpha', columns: state.ui.columns },
    interface: state.interface,
  });

  await page.getByRole('button', { name: 'Mutate restored snapshots' }).click();
  const baselines = await readOutput('Baseline snapshots');
  expect(baselines.baselineInterface.sources[0].mapping.name).toBe('name');
  expect(baselines.baselineCache.primary[0].nested.value).toBe('baseline cache');
  expect(baselines.baselineData[0].nested.value).toBe('baseline draft');
});

// @terra-test-id docs.datatable.save.action-routing-variants
test('save routes prioritize export, support zero-argument handlers, and use the default download name', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-save-harness/');
  const readOutput = async (label: string) => JSON.parse((await page.getByLabel(label).textContent()) ?? 'null');

  await page.getByTestId('export-controls').getByRole('button', { name: 'Save', exact: true }).click();
  expect(await readOutput('Exported payload')).toMatchObject({
    schema: [{ name: 'name', type: 'text' }],
    updates: [{ _id: 'a', name: 'Alpha' }],
  });
  expect(await readOutput('Saved payload')).toBeNull();
  expect(await readOutput('Save after export called')).toBe(false);

  await page.getByTestId('zero-argument-controls').getByRole('button', { name: 'Save', exact: true }).click();
  expect(await readOutput('Zero argument save called')).toBe(true);

  await page.getByTestId('download-controls').getByRole('button', { name: 'Save', exact: true }).click();
  expect(await readOutput('Download request')).toEqual({ samePayload: true, name: '_data.json' });
});

// @terra-test-id docs.datatable.filter.store-sync
test('filter input synchronizes when its shared query store is reset externally', { tag: '@viewport:xl' }, async ({ page }) => {
  await page.goto('/datatable-filter-harness/');
  const filter = page.getByPlaceholder('Filter');

  await filter.fill('name:Alpha');
  await page.getByRole('button', { name: 'Reset filter store' }).click();
  await expect(filter).toHaveValue('');
  await expect(page.getByLabel('Filter query')).toHaveText('');
});

test(
  'public DataTable save callback receives the edited record patch',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture checks the table edit and save path at the canonical desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/');

    await page.locator('tbody tr').first().getByRole('textbox').fill('Gamma');
    const save = page.getByRole('button', { name: 'Save', exact: true });
    await expect(save).toBeEnabled();
    await save.click();

    expect(JSON.parse((await page.getByLabel('Save payload').textContent()) ?? '').updates).toEqual([{ _id: 'a', name: 'Gamma', group: 'same' }]);
  },
);

// @terra-test-id docs.datatable.toggle-list.disabled-default
test(
  'public DataTable toggle list disables locked items and reports enabled changes',
  {
    tag: '@viewport:xl',
    annotation: {
      type: 'viewport-reason',
      description: 'The fixture checks the toggle-list editor contract at the canonical desktop width.',
    },
  },
  async ({ page }) => {
    await page.goto('/datatable-harness/');

    const toggles = page.getByRole('switch');
    await expect(toggles).toHaveCount(3);
    await expect(toggles.nth(0)).toBeDisabled();
    await expect(toggles.nth(1)).toBeEnabled();
    await expect(toggles.nth(2)).toBeEnabled();
    await toggles.nth(1).click();
    await expect(page.getByLabel('Toggle payload')).toHaveText('{"item":{"id":"editable","label":"Editable item","checked":false,"disabled":false},"checked":true}');
    await toggles.nth(2).click();
    await expect(page.getByLabel('Toggle payload')).toHaveText('{"item":{"id":"default-enabled","label":"Default-enabled item","checked":false},"checked":true}');
  },
);
