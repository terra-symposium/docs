import assert from 'node:assert/strict';
import test from 'node:test';
import { hasWarrant } from '../../runtime/server.mjs';
import { normalizeWarrantTarget, warrantAccess } from '../../runtime/warrants.mjs';

// @terra-test-id docs.hosted-warrants.global-access
test('hosted Docs global write and admin warrants grant both read and write', () => {
  for (const warrant of ['docs:admin', 'docs:write', 'docs/*', 'docs/write/*']) {
    assert.equal(hasWarrant([warrant], 'guides/setup/index.md', 'read'), true, warrant);
    assert.equal(hasWarrant([warrant], 'guides/setup/index.md', 'write'), true, warrant);
  }
});

// @terra-test-id docs.hosted-warrants.scoped-access
test('hosted Docs scoped warrants inherit to descendants but not sibling paths', () => {
  const path = 'social-media/posting/index.md';

  assert.equal(hasWarrant(['docs/read/social-media'], path, 'read'), true);
  assert.equal(hasWarrant(['docs/read/social-media'], path, 'write'), false);
  assert.equal(hasWarrant(['docs/write/social-media'], path, 'read'), true);
  assert.equal(hasWarrant(['docs/write/social-media'], path, 'write'), true);
  assert.equal(hasWarrant(['docs/read/social-media'], 'social-media-updates/index.md', 'read'), false);
});

// @terra-test-id docs.hosted-warrants.document-access
test('hosted Docs document warrants match document routes and reject unknown grants', () => {
  assert.equal(hasWarrant(['docs/write/social-media/posting'], 'social-media/posting.md', 'write'), true);
  assert.equal(hasWarrant(['docs/write/social-media/posting'], 'social-media/other/index.md', 'write'), false);
  assert.equal(hasWarrant(['docs/read/*'], 'social-media/posting/index.md', 'read'), true);
  assert.equal(hasWarrant(['docs/read/*'], 'social-media/posting/index.md', 'write'), false);
  assert.equal(hasWarrant(['docs/admin'], 'social-media/posting/index.md', 'write'), false);
  assert.equal(hasWarrant(['docs/write/social-media/posting/details'], 'social-media/posting/details.md', 'write'), true);
  assert.equal(hasWarrant(['docs/write/social-media/posting/details'], 'social-media/posting/details/faq.md', 'write'), false);
});

// @terra-test-id docs.hosted-warrants.legacy-format
test('former section and group warrants preserve write access and inherit to child pages', () => {
  const path = 'social-media/posting/index.md';

  assert.equal(hasWarrant(['social-media'], path, 'write'), true);
  assert.equal(hasWarrant(['social-media'], path, 'read'), true);
  assert.equal(hasWarrant(['social-media/posting'], path, 'write'), true);
  assert.equal(hasWarrant(['share/link/document/social-media'], path, 'write'), false);
  assert.equal(hasWarrant(['docs/read/social-media'], path, 'write'), false);
  assert.equal(hasWarrant(['social-media/posting/details'], path, 'write'), false);
  assert.deepEqual(warrantAccess(['social-media'], 'write', 'social-media/posting'), {
    granted: true,
    managedHere: false,
  });
  assert.deepEqual(warrantAccess(['social-media/posting'], 'write', 'social-media/posting'), {
    granted: true,
    managedHere: true,
  });
});

// @terra-test-id docs.hosted-warrants.ordered-paths
test('warrant matching follows the previous ordering-prefix normalization', () => {
  const path = '0-consumer/1-authoring/2-leaf/index.md';
  assert.equal(normalizeWarrantTarget(path), '0-consumer/authoring/leaf');
  assert.equal(hasWarrant(['docs/write/0-consumer/1-authoring'], path, 'write'), true);
});
