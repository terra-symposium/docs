/**
 * tests/datatable/unit/datatable.test.mjs
 * Exercises DataTable behavior and public contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyFilter,
  applyViewToSchema,
  assignCacheRows,
  assignNestedVal,
  buildSchemaSnapshot,
  coerceRecords,
  coerceUi,
  coerceViewCfg,
  collectUniqueValues,
  computeRecordUpdates,
  createCacheStore,
  createId,
  deepClone,
  download,
  createInterfaceExport,
  createInterfaceStore,
  extract,
  extractInlineSort,
  extractInlineSorts,
  extractRows,
  extractVisibleCells,
  extractViewFieldOrder,
  fieldLabel,
  formatValue,
  get,
  getAccessor,
  getAccessorKey,
  hasAccessor,
  isNamed,
  isPatchBundle,
  mergeLocalRecords,
  normDraft,
  normRecordIds,
  omitRecordKey,
  parse,
  parseFilterQuery,
  renameRecordKey,
  replaceListVal,
  replaceMappingVal,
  res,
  resCacheBucket,
  resPreviewField,
  setDeep,
  sortFieldsByName,
  sortText,
  stripInlineSort,
  toBoolean,
  toDate,
  toStr,
  toTrimmedString,
  valid,
} from '@terra-symposium/docs/datatable';
import { createCols, getColId } from '../../../dist/lib/components/datatable/features/columns.js';

// DATA
import { ATTR_TYPES, EMPTY_VIEW_CFG } from '@terra-symposium/docs/datatable';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.datatable.columns.compose
// @terra-test-id docs.datatable.columns.compose
test('DataTable columns preserve custom position, schema order, and nested edit contracts', () => {
  const record = {
    _id: 'row-1',
    title: 'Document',
    profile: { name: 'Ada', email: 'ada@example.test' },
  };
  const updates = [];
  const cols = createCols({
    custom: [
      { id: 'title', accessorKey: 'title', header: 'Pinned title' },
      { id: 'actions', header: 'Actions', meta: { position: 'end' } },
    ],
    data: [record],
    fields: [
      { name: 'title', type: 'text' },
      { name: 'profile', type: 'object', aliases: { __label: 'Profile details' } },
      { name: 'profile.email', type: 'text', hidden: true },
      { name: 'profile.name', type: 'text', preview: true },
      { name: 'status', type: 'text', hidden: true },
    ],
    handleUpdate: (...args) => updates.push(args),
    options: {},
    slots: {},
    view: { groups: [{ fields: ['profile.email', 'title', 'profile.name', 'profile.email'] }] },
  });

  assert.deepEqual(
    cols.map(({ id }) => id),
    ['title', 'profile', 'actions'],
  );
  assert.equal(cols[0].header, 'Pinned title');
  assert.equal(cols[1].header, 'Profile details');
  assert.equal(cols[1].accessorFn(record), 'Ada');
  assert.equal(getColId({ id: 'stable' }), 'stable');
  assert.equal(getColId({ accessorKey: 'fallback' }), 'fallback');
  assert.equal(getColId({}), null);
  assert.deepEqual(
    createCols({
      custom: [],
      data: [],
      fields: [],
      loading: true,
      options: {},
      slots: {},
      view: null,
    }),
    [],
  );

  const findField = (node) => {
    if (!node || typeof node !== 'object') return undefined;
    if (node.props?.attribute?.name === 'profile.name') return node;
    const children = node.props?.children;
    for (const child of Array.isArray(children) ? children : [children]) {
      const found = findField(child);
      if (found) return found;
    }
    return undefined;
  };
  const nestedField = findField(cols[1].cell({ row: { original: record }, column: { id: 'profile' } }));
  assert.ok(nestedField, 'nested member is rendered as an editable field');
  nestedField.props.update('Grace');
  assert.deepEqual(updates, [['row-1', 'profile.name', 'Grace']]);
  assert.equal(cols[1].cell({ row: { original: record }, column: { id: '' } }), null);
});

// @terra-test-id datatable.utils.download
test('DataTable download encodes formatted JSON and clicks a named anchor', () => {
  const prevDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const anchors = [];
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement(tag) {
        assert.equal(tag, 'a');
        const anchor = {
          clickCount: 0,
          click() {
            this.clickCount += 1;
          },
        };
        anchors.push(anchor);
        return anchor;
      },
    },
  });

  try {
    download({ title: 'A & B', nested: { count: 2 } }, 'records.json');
    assert.equal(anchors.length, 1);
    assert.equal(anchors[0].download, 'records.json');
    assert.equal(anchors[0].href, `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify({ title: 'A & B', nested: { count: 2 } }, null, 2))}`);
    assert.equal(anchors[0].clickCount, 1);
  } finally {
    if (prevDocument) Object.defineProperty(globalThis, 'document', prevDocument);
    else delete globalThis.document;
  }
});

// @terra-test-id docs.datatable.records.coerce
test('DataTable package API parses filters and normalizes supported record envelopes', () => {
  assert.deepEqual(parse('status:active AND count>=2'), {
    and: [
      { key: 'status', operator: '=', value: 'active', negated: false },
      { key: 'count', operator: '>=', value: '2', negated: false },
    ],
    or: [],
  });
  assert.deepEqual(parse('!archived:true').and, [{ key: 'archived', operator: '=', value: 'true', negated: true }]);

  const input = { updates: [{ _id: 'a', nested: { value: 1 } }, null] };
  const records = coerceRecords(input);
  assert.deepEqual(records, [{ _id: 'a', nested: { value: 1 } }]);
  records[0].nested.value = 2;
  assert.equal(input.updates[0].nested.value, 1, 'normalized records do not mutate caller data');
  assert.deepEqual(coerceRecords('{malformed'), []);
});

// @terra-test-id docs.datatable.records.compute-updates
test('DataTable exports only changed persistent fields as nested patches', () => {
  const original = [
    { _id: '1', profile: { name: 'Before', role: 'editor' }, transient: 'old', tenant: 'north' },
    { _id: '2', profile: { name: 'Stable' }, tenant: 'south' },
  ];
  assert.deepEqual(
    computeRecordUpdates({
      data: [
        {
          _id: '1',
          profile: { name: 'After', role: 'editor' },
          transient: 'new',
          tenant: 'north',
        },
        { _id: '2', profile: { name: 'Stable' }, tenant: 'south' },
      ],
      original,
      schema: [
        { name: 'profile.name', type: 'string' },
        { name: 'transient', type: 'string' },
      ],
      mergeKey: 'tenant',
      persist: (_record, field) => field.name !== 'transient',
    }),
    [{ _id: '1', profile: { name: 'After' }, tenant: 'north' }],
  );
  assert.equal(original[0].profile.name, 'Before', 'diff generation does not mutate the baseline');
});

test('DataTable path extraction ignores empty arrays and scalar roots', () => {
  assert.deepEqual(extract({ values: [], count: 0 }, 'record'), ['record.count']);
  assert.deepEqual(extract([], 'record'), []);
  assert.deepEqual(extract('record'), []);
});

test('DataTable nested assignment replaces non-object path segments', () => {
  const tgt = { profile: 'legacy', tags: [{ name: 'old' }] };
  assignNestedVal(tgt, '.profile..name.', 'Ada');
  assignNestedVal(tgt, 'tags.0.name', 'new');

  assert.deepEqual(tgt, { profile: { name: 'Ada' }, tags: { 0: { name: 'new' } } });
});

// @terra-test-id docs.datatable.records.compute-updates-new-rows
test('DataTable export includes new records and preserves nested merge keys on changed rows', () => {
  const data = [
    { _id: 'existing', profile: { name: 'Grace' }, tenant: { id: 'north' } },
    { _id: 'new', profile: { name: 'Lin' }, tenant: { id: 'south' }, extra: true },
  ];

  assert.deepEqual(
    computeRecordUpdates({
      data,
      original: [{ _id: 'existing', profile: { name: 'Ada' }, tenant: { id: 'north' } }],
      schema: [{ name: 'profile.name', type: 'text' }],
      mergeKey: 'tenant.id',
    }),
    [
      { _id: 'existing', profile: { name: 'Grace' }, tenant: { id: 'north' } },
      { _id: 'new', profile: { name: 'Lin' }, tenant: { id: 'south' }, extra: true },
    ],
  );
  assert.deepEqual(data[0], {
    _id: 'existing',
    profile: { name: 'Grace' },
    tenant: { id: 'north' },
  });
});

// @terra-test-id docs.datatable.cache.is-patch-bundle
// @terra-test-id docs.datatable.cache.extract-rows
// @terra-test-id docs.datatable.cache.resolve
// @terra-test-id docs.datatable.cache.assign-rows
test('DataTable cache helpers distinguish patch bundles and extract supported rows', () => {
  const bundle = { updates: [{ _id: '1' }], cursor: 'next' };
  assert.deepEqual(ATTR_TYPES, ['text', 'number', 'boolean', 'date', 'select', 'image', 'phone', 'url']);
  assert.equal(isPatchBundle(bundle), true);
  assert.equal(isPatchBundle({ updates: 'bad' }), false);
  assert.equal(isPatchBundle({}), false);
  assert.equal(isPatchBundle(null), false);
  const rows = [{ _id: 'array-row' }];
  assert.equal(isPatchBundle({ updates: rows }), true);
  assert.equal(extractRows(rows), rows);
  assert.deepEqual(extractRows(bundle), bundle.updates);
  assert.deepEqual(extractRows(undefined), []);
  assert.deepEqual(extractRows({ updates: 'bad' }), []);
  assert.deepEqual(resCacheBucket(bundle), { rows: bundle.updates, bundle });
  assert.deepEqual(assignCacheRows(bundle, [{ _id: '2' }]), {
    updates: [{ _id: '2' }],
    cursor: 'next',
  });
  assert.deepEqual(assignCacheRows(undefined, ['row']), ['row']);
  assert.equal(createInterfaceStore({ fields: [], sources: [], mergeKey: 'id' }).get().mergeKey, 'id');
  assert.deepEqual(createCacheStore({ local: bundle }).get(), { local: bundle });
});

// @terra-test-id docs.datatable.view-config.behavior
test('DataTable field and view helpers sanitize persisted settings and preserve configured order', () => {
  assert.deepEqual(
    coerceUi({
      filter: ' status:active ',
      columns: {
        order: ['name', '', 'status'],
        sizing: { name: 240, status: Infinity, bad: 'wide' },
        visibility: { name: true, status: 'hidden' },
      },
    }),
    {
      filter: ' status:active ',
      columns: { order: ['name', 'status'], sizing: { name: 240 }, visibility: { name: true } },
    },
  );
  assert.equal(coerceUi(null).filter, '');
  assert.deepEqual(EMPTY_VIEW_CFG, { groups: [] });
  const view = coerceViewCfg([null, { label: 'Identity', fields: ['name', 'name', 3, 'email'] }, { header: 'Status', fields: ['active'] }]);
  assert.deepEqual(view, {
    groups: [
      { id: 'Identity', label: 'Identity', fields: ['name', 'email'] },
      { id: 'Status', label: 'Status', fields: ['active'] },
    ],
  });
  const schema = [
    { name: 'email', type: 'text' },
    { name: 'name', type: 'text', hidden: true },
    { name: 'active', type: 'boolean' },
    { name: '', type: 'text' },
  ];
  assert.equal(isNamed(schema[0]), true);
  assert.equal(isNamed(schema[3]), false);
  assert.deepEqual(
    extractViewFieldOrder(schema, view).ordered.map(({ name }) => name),
    ['name', 'email', 'active'],
  );
  const applied = applyViewToSchema(schema, view);
  assert.deepEqual(
    applied.slice(0, 3).map(({ name, hidden }) => [name, hidden]),
    [
      ['name', false],
      ['email', undefined],
      ['active', undefined],
    ],
  );
  assert.equal(applied[3].name, '');
});

// @terra-test-id docs.datatable.persisted-ui.legacy
test('DataTable UI normalization accepts legacy cols and filters unsupported persisted values', () => {
  const input = {
    filter: 42,
    cols: {
      order: ['name', '   ', 3],
      sizing: { name: 0, status: Number.NaN, unknown: 'wide' },
      visibility: { name: false, status: 'hidden' },
    },
  };

  assert.deepEqual(coerceUi(input), {
    filter: '',
    columns: {
      order: ['name'],
      sizing: { name: 0 },
      visibility: { name: false },
    },
  });
  assert.deepEqual(input.cols.order, ['name', '   ', 3]);
  assert.equal(Number.isNaN(input.cols.sizing.status), true);
});

test('DataTable record normalization accepts legacy d envelopes after updates', () => {
  assert.deepEqual(coerceRecords({ d: [{ _id: 'legacy' }, null, 'skip'] }), [{ _id: 'legacy' }]);
  assert.deepEqual(coerceRecords({ updates: [{ _id: 'current' }], d: [{ _id: 'legacy' }] }), [{ _id: 'current' }]);
});

// @terra-test-id docs.datatable.view-config.legacy
test('DataTable view normalization accepts object envelopes and preserves source indexes', () => {
  const input = {
    groups: [null, { label: 'Identity', fields: ['name', 'name', 2] }, { fields: [] }],
  };

  assert.deepEqual(coerceViewCfg(input), {
    groups: [
      { id: 'Identity', label: 'Identity', fields: ['name'] },
      { id: 'group_3', label: 'Group', fields: [] },
    ],
  });
  assert.deepEqual(input.groups[1].fields, ['name', 'name', 2]);
});

// @terra-test-id docs.datatable.sort.text
test('DataTable text sorting ignores case and compares embedded numbers numerically', () => {
  assert.ok(sortText('field2', 'field10') < 0);
  assert.equal(sortText('Alpha', 'alpha'), 0);
  assert.equal(sortText('', ''), 0);
});

// @terra-test-id docs.datatable.sort.fields
test('DataTable fields sort numerically without mutating the schema array', () => {
  const fields = [
    { name: 'field10', type: 'text' },
    { name: 'email', type: 'text' },
    { name: 'field2', type: 'text' },
  ];
  const sorted = sortFieldsByName(fields);

  assert.deepEqual(
    sorted.map(({ name }) => name),
    ['email', 'field2', 'field10'],
  );
  assert.notEqual(sorted, fields);
  assert.deepEqual(
    fields.map(({ name }) => name),
    ['field10', 'email', 'field2'],
  );
});

// @terra-test-id docs.datatable.view-config.create-id
test('DataTable ID creation uses native UUIDs and its deterministic fallback shape', () => {
  const prevCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  // hygiene-ignore single-use -- Capture the original random implementation before stubbing it so finally restores exactly that function.
  const prevRandom = Math.random;

  try {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { randomUUID: () => 'uuid-fixture' },
    });
    assert.equal(createId(), 'uuid-fixture');

    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} });
    Math.random = () => 0.5;
    assert.equal(createId(), 'grp_i');
  } finally {
    Math.random = prevRandom;
    if (prevCrypto) Object.defineProperty(globalThis, 'crypto', prevCrypto);
    else delete globalThis.crypto;
  }
});

test('DataTable draft normalization returns the base row when no draft exists', () => {
  const base = { _id: 'row-1', name: 'Ada', status: 'active' };

  assert.equal(normDraft(base), base);
});

// @terra-test-id docs.datatable.accessor.invalid
test('DataTable accessors reject empty keys and nonfunction callbacks', () => {
  assert.equal(getAccessorKey({ accessorKey: '' }), '');
  assert.equal(hasAccessor({ accessorKey: '' }), false);
  assert.equal(getAccessorKey({ accessorKey: 3 }), null);
  assert.equal(getAccessor({ accessorFn: 'not a function' }), null);
  assert.equal(hasAccessor({ accessorFn: 'not a function' }), false);
});

test('DataTable field labels trim configured aliases before using the path leaf', () => {
  assert.equal(
    fieldLabel({
      name: 'profile.displayName',
      type: 'text',
      aliases: { __label: '  Full name  ' },
    }),
    'Full name',
  );
  assert.equal(fieldLabel({ name: 'profile.displayName', type: 'text', aliases: { __label: '   ' } }), 'displayName');
  assert.equal(fieldLabel({ name: 'status', type: 'text' }), 'status');
  assert.equal(fieldLabel({ name: '', type: 'text' }), '');
});

test('DataTable mapping replacement preserves the original object for an unmatched source key', () => {
  const mapping = { displayName: 'full_name', email: 'email_address' };
  const result = replaceMappingVal(mapping, 'missing_key', 'replacement');

  assert.equal(result, mapping);
  assert.deepEqual(result, { displayName: 'full_name', email: 'email_address' });
});

// @terra-test-id docs.datatable.accessor.valid
test('DataTable field accessors, drafts, labels, aliases, and type validation have stable behavior', () => {
  const keyCol = { accessorKey: 'profile.name' };
  const computedCol = { accessorFn: (row, i) => `${i}:${row.name}` };
  assert.equal(getAccessorKey(keyCol), 'profile.name');
  assert.equal(getAccessorKey(computedCol), null);
  assert.equal(getAccessor(computedCol)({ name: 'Ada' }, 2), '2:Ada');
  assert.equal(getAccessor(keyCol), null);
  assert.equal(hasAccessor(keyCol), true);
  assert.equal(hasAccessor({ id: 'display' }), false);
  assert.deepEqual(normDraft({ _id: 'original', name: 'Ada' }, { _id: ' ', name: 'Grace' }), {
    _id: 'original',
    name: 'Grace',
  });
  assert.equal(toTrimmedString(42), '42');
  assert.equal(toTrimmedString('  keep  ', { preserveWhitespace: true }), '  keep  ');
  assert.equal(toTrimmedString({ value: 1 }), '');
  assert.equal(fieldLabel({ name: 'profile.displayName', type: 'text' }), 'displayName');
  assert.equal(fieldLabel({ name: 'profile.displayName', type: 'text', aliases: { __label: 'Full name' } }), 'Full name');
  assert.equal(res(null, { name: 'status', type: 'text', aliases: { null: 'Unknown' } }), 'Unknown');
  assert.equal(res('active', { name: 'status', type: 'text', aliases: { active: 'Active' } }), 'Active');
  assert.equal(valid('+1 (555) 010-1234', 'phone'), true);
  assert.equal(valid('call me', 'phone'), false);
  assert.equal(valid('https://example.org/docs', 'url'), true);
  assert.equal(valid('javascript:alert(1)', 'url'), false);
  assert.equal(valid('', 'url'), true);
  assert.deepEqual(
    sortFieldsByName([
      { name: 'z', type: 'text' },
      { name: 'A', type: 'text' },
    ]).map(({ name }) => name),
    ['A', 'z'],
  );
  assert.equal(
    resPreviewField(
      [
        { name: 'person.name', type: 'text' },
        { name: 'person.email', type: 'text', preview: true },
      ],
      'person',
    ).name,
    'person.email',
  );
});

test('DataTable preview field resolution prioritizes marked nested fields and reports misses', () => {
  const fields = [
    { name: 'person.name', type: 'text' },
    { name: 'person.email', type: 'text', preview: true },
    { name: 'person.phone', type: 'text' },
    { name: 'person', type: 'text' },
  ];

  assert.equal(resPreviewField(fields, 'person'), fields[1]);
  assert.equal(resPreviewField([fields[0], fields[2]], 'person'), fields[0]);
  assert.equal(resPreviewField(fields, 'person.phone'), fields[2]);
  assert.equal(resPreviewField(fields, 'missing'), undefined);
  assert.deepEqual(
    fields.map(({ name }) => name),
    ['person.name', 'person.email', 'person.phone', 'person'],
  );
});

// @terra-test-id docs.datatable.schema.snapshot
test('DataTable schema snapshots combine field mappings and source policies without mutating input', () => {
  const configuration = {
    mergeKey: 'email',
    fields: [
      { name: 'email', type: 'text' },
      { name: 'name', type: 'text', transforms: { old: 'full_name' } },
    ],
    sources: [
      {
        id: 'crm',
        name: 'CRM',
        source: 'remote',
        type: 'primary',
        mergeMode: 'upsert',
        recordCount: 4,
        status: 'active',
        mapping: { name: 'display_name' },
        defaults: { email: 'unknown@example.org' },
        overrides: { name: 'preferred_name' },
      },
    ],
  };
  assert.deepEqual(buildSchemaSnapshot(configuration), [
    {
      name: 'email',
      type: 'text',
      transforms: {},
      sources: { crm: { mode: 'upsert', mergeKey: true, default: 'unknown@example.org' } },
    },
    {
      name: 'name',
      type: 'text',
      transforms: { old: 'full_name', crm: 'display_name' },
      sources: { crm: { mode: 'upsert', override: 'preferred_name' } },
    },
  ]);
  assert.deepEqual(configuration.fields[1].transforms, { old: 'full_name' });
});

// @terra-test-id docs.datatable.records.merge-local
// @terra-test-id docs.datatable.records.normalize-ids
test('DataTable record helpers clone, merge, normalize IDs, and build one complete export bundle', () => {
  const local = [{ _id: '1', profile: { name: 'Ada' } }];
  const merged = mergeLocalRecords(local, [
    { _id: '1', active: true },
    { _id: '2', profile: { name: 'Grace' } },
  ]);
  assert.deepEqual(merged, [
    { _id: '1', profile: { name: 'Ada' }, active: true },
    { _id: '2', profile: { name: 'Grace' } },
  ]);
  merged[0].profile.name = 'Changed';
  assert.equal(local[0].profile.name, 'Ada');
  assert.deepEqual(
    normRecordIds([{ _id: '8' }, { _id: '8' }, {}, { _id: ' 9 ' }]).map(({ _id }) => _id),
    ['8', '9', '10', '11'],
  );
  const exported = createInterfaceExport({
    configuration: {
      mergeKey: 'tenant',
      fields: [
        { name: 'name', type: 'text' },
        { name: 'temporary', type: 'text' },
      ],
      sources: [],
    },
    data: [{ _id: '1', name: 'After', temporary: 'draft', tenant: 'north' }],
    original: [{ _id: '1', name: 'Before', temporary: 'old', tenant: 'north' }],
    local: [{ _id: '1', name: 'Before', tenant: 'north' }],
    ui: { filter: 'name:After', columns: { order: ['name'], sizing: {}, visibility: {} } },
    persist: (_row, field) => field.name !== 'temporary',
  });
  assert.deepEqual(exported.updates, [{ _id: '1', name: 'After', tenant: 'north' }]);
  assert.deepEqual(exported.local, [{ _id: '1', name: 'After', tenant: 'north' }]);
  assert.deepEqual(exported.interface.fields, exported.schema);
  exported.ui.columns.order.push('mutated');
  assert.deepEqual(exported.interface.fields, exported.schema);
});

test('DataTable shared filter helpers parse, evaluate, and apply query groups and inline sort directives', () => {
  assert.deepEqual(parseFilterQuery('status:active AND count>=2'), {
    and: [
      { key: 'status', operator: '=', value: 'active', negated: false },
      { key: 'count', operator: '>=', value: '2', negated: false },
    ],
    or: [],
  });
  const records = [
    { status: 'active', count: 4 },
    { status: 'paused', count: 1 },
  ];
  assert.deepEqual(applyFilter(records, parseFilterQuery('status:active AND count>=2')), [records[0]]);
  assert.deepEqual(applyFilter(records, parseFilterQuery('status:paused OR count>=4')), records);
  assert.deepEqual(extractInlineSorts('status:active Sort:name:ascending Sort:has:profile.email:desc'), [
    { id: 'name', desc: false, mode: 'value' },
    { id: 'profile.email', desc: true, mode: 'has' },
  ]);
  assert.deepEqual(extractInlineSort('Sort:count:desc'), {
    id: 'count',
    desc: true,
    mode: 'value',
  });
  assert.equal(stripInlineSort('status:active Sort:name:desc'), 'status:active');
});

// @terra-test-id datatable.shared.scalar-nested-path
test('DataTable shared scalar and nested-path helpers handle values without mutating inputs', () => {
  assert.equal(formatValue(new Date('2026-01-02T00:00:00.000Z')), '2026-01-02T00:00:00.000Z');
  assert.equal(formatValue([1, 'x']), '[1, x]');
  const clone = deepClone({ nested: [{ value: 1 }] });
  clone.nested[0].value = 2;
  assert.equal(clone.nested[0].value, 2);
  assert.equal(toBoolean(' NO '), false);
  assert.equal(toBoolean('yes'), true);
  const src = { profile: { name: 'Ada' } };
  assert.equal(get(src, 'profile.name'), 'Ada');
  assert.equal(get(src, ''), src);
  assert.equal(setDeep(src, 'profile.name', 'Grace').profile.name, 'Grace');
  assert.equal(src.profile.name, 'Ada');
  assert.equal(toStr(undefined), '');
  assert.equal(toStr({ name: 'Docs' }), '{"name":"Docs"}');
  assert.equal(toDate('not a date'), null);
  assert.equal(toDate(null), null);
  assert.equal(toDate(undefined), null);
  assert.equal(toDate(true), null);
  assert.equal(toDate(0).toISOString(), '1970-01-01T00:00:00.000Z');
  assert.equal(toDate(1n).getTime(), 1);
  assert.equal(toDate(new Date(Number.NaN)), null);
  assert.equal(toDate({ unsupported: true }), null);
  assert.deepEqual(extract({ profile: { name: 'Ada' }, tags: [{ type: 'docs' }] }), ['profile.name', 'tags.0.type']);
  assert.deepEqual(collectUniqueValues([{ status: 'active' }, { status: 'active' }, {}], 'status'), ['active']);
  assert.deepEqual(extractVisibleCells({ getVisibleCells: () => ['visible'] }), ['visible']);
  assert.deepEqual(extractVisibleCells(undefined), []);
  const tgt = {};
  assert.deepEqual(assignNestedVal(tgt, 'also.nested', 3), undefined);
  assignNestedVal(tgt, 'profile.name', 'Ada');
  assignNestedVal(tgt, '', 'ignored');
  assert.deepEqual(tgt, { profile: { name: 'Ada' }, also: { nested: 3 } });
  assert.deepEqual(omitRecordKey({ a: 1, b: 2 }, 'a'), { b: 2 });
  assert.deepEqual(renameRecordKey({ a: 1, b: 2 }, 'a', 'renamed'), { b: 2, renamed: 1 });
  assert.deepEqual(replaceMappingVal({ name: 'full_name' }, 'full_name', 'display_name'), {
    name: 'display_name',
  });
  assert.deepEqual(replaceMappingVal({ name: 'full_name' }, 'full_name'), {});
  assert.deepEqual(replaceListVal(['a', 'b'], 'a', 'c'), ['b', 'c']);
});
