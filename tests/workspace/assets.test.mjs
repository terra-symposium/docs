/**
 * tests/workspace/assets.test.mjs
 * Chunked asset upload request and failure contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { actionProxy } from '../../dist/lib/lib/runtime/action-proxy.js';
import { uploadAssetChunked } from '../../dist/lib/lib/workspace/assets.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Runs an asset upload test against a temporary host action and restores the original action even on failure.
 *
 * @param handler Disposable host action implementation.
 * @param run Test callback using the temporary implementation.
 *
 * @return The callback's result.
 */
const withUploadAction = async (handler, run) => {
  // hygiene-ignore single-use -- Capture the original function before installing the test stub so cleanup can restore it exactly.
  const original = actionProxy.invoke;
  actionProxy.invoke = handler;
  try {
    return await run();
  } finally {
    actionProxy.invoke = original;
  }
};
/**
 * Projects the submitted multipart fields into a record for exact request assertions.
 *
 * @param form The captured FormData request body.
 *
 * @return The named submitted field values.
 */
const formVals = (form) => Object.fromEntries([...form.entries()]);

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.assets.single-chunk
test('workspace.assets.upload sends one empty file chunk and returns host metadata', async () => {
  const calls = [];
  await withUploadAction(
    async (op, form) => {
      calls.push({ operation: op, values: formVals(form), file: form.get('file') });
      return { data: { id: 'asset-1', path: 'images/empty.png', name: 'empty.png' } };
    },
    async () => {
      assert.deepEqual(await uploadAssetChunked(new File([], 'empty.png', { type: 'image/png' }), 'images/empty.png'), { id: 'asset-1', path: 'images/empty.png', name: 'empty.png' });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].operation, 'write.asset.upload');
      assert.equal(calls[0].file.name, 'empty.png');
      assert.equal(calls[0].file.size, 0);
      assert.equal(calls[0].values.path, 'images/empty.png');
      assert.equal(calls[0].values.chunkIndex, '0');
      assert.equal(calls[0].values.totalChunks, '1');
    },
  );
  assert.equal(calls.length, 1);
});

// @terra-test-id docs.workspace.assets.chunk-sequence
test('workspace.assets.upload sends ordered chunks with options and reports per-chunk progress', async () => {
  const chunkSize = 0.9 * 1024 * 1024;
  const calls = [];
  const progress = [];
  await withUploadAction(
    async (op, form) => {
      calls.push({ operation: op, values: formVals(form), file: form.get('file') });
      return {
        data: calls.length === 2 ? { id: 'asset-final', compressedSize: 12 } : { id: 'partial' },
      };
    },
    async () => {
      assert.deepEqual(
        await uploadAssetChunked(
          new File([new Uint8Array(Math.ceil(chunkSize) + 3)], 'diagram.png', {
            type: 'image/png',
          }),
          'docs/diagram.png',
          {
            resize: true,
            grayscale: true,
            previewAssetPath: 'preview/diagram.png',
            onProgress: (event) => progress.push(event),
          },
        ),
        { id: 'asset-final', compressedSize: 12 },
      );
      assert.equal(calls.length, 2);
      assert.deepEqual(
        calls.map(({ operation: op }) => op),
        ['write.asset.upload', 'write.asset.upload'],
      );
      assert.deepEqual(
        calls.map(({ values: vals }) => [vals.chunkIndex, vals.totalChunks]),
        [
          ['0', '2'],
          ['1', '2'],
        ],
      );
      assert.ok(calls.every(({ values: vals }) => vals.path === 'docs/diagram.png'));
      assert.ok(calls.every(({ values: vals }) => vals.resize === 'true'));
      assert.ok(calls.every(({ values: vals }) => vals.grayscale === 'true'));
      assert.ok(calls.every(({ values: vals }) => vals.assetPath === 'preview/diagram.png'));
      assert.deepEqual(
        calls.map(({ file: chunk }) => chunk.size),
        [Math.floor(chunkSize), 4],
      );
      assert.deepEqual(progress, [
        { bytes: Math.floor(chunkSize), currentChunk: 1, totalChunks: 2 },
        { bytes: 4, currentChunk: 2, totalChunks: 2 },
      ]);
    },
  );
  assert.equal(calls.length, 2);
});

// @terra-test-id docs.workspace.assets.action-error
test('workspace.assets.upload stops after an action error and preserves its message', async () => {
  const calls = [];
  const errs = [];
  // hygiene-ignore single-use -- Capture the original console method before installing the test stub so teardown restores it.
  const originalErr = console.error;
  console.error = (...args) => errs.push(args);
  try {
    await withUploadAction(
      async (op) => {
        calls.push(op);
        return { error: { message: 'upload rejected' } };
      },
      async () => {
        await assert.rejects(uploadAssetChunked(new File([new Uint8Array(Math.ceil(0.9 * 1024 * 1024) + 1)], 'large.bin'), 'large.bin'), /upload rejected/);
        assert.deepEqual(calls, ['write.asset.upload']);
        assert.equal(errs.length, 1);
        assert.match(errs[0][0], /Error on chunk 0/);
      },
    );
    assert.deepEqual(calls, ['write.asset.upload']);
  } finally {
    console.error = originalErr;
  }
});

// @terra-test-id docs.workspace.assets.action-error-instance
test('workspace.assets.upload preserves native Error messages from the host action', async () => {
  // hygiene-ignore single-use -- Capture the original console method before installing the test stub so teardown restores it.
  const originalErr = console.error;
  // hygiene-ignore single-use -- Capture the original host action before installing the fixture so teardown restores it.
  const originalInvoke = actionProxy.invoke;
  console.error = () => {};
  actionProxy.invoke = async () => ({ error: new Error('native host failure') });
  try {
    await assert.rejects(uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'), (err) => err instanceof Error && err.message === 'native host failure');
  } finally {
    actionProxy.invoke = originalInvoke;
    console.error = originalErr;
  }
});

// @terra-test-id docs.workspace.assets.action-error-fallback
test('workspace.assets.upload uses a safe fallback for malformed host error messages', async () => {
  // hygiene-ignore single-use -- Capture the original console method before installing the test stub so teardown restores it.
  const originalErr = console.error;
  // hygiene-ignore single-use -- Capture the original host action before installing the fixture so teardown restores it.
  const originalInvoke = actionProxy.invoke;
  console.error = () => {};
  actionProxy.invoke = async () => ({ error: { message: 42 } });
  try {
    await assert.rejects(uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'), /Action rejected the payload/);
  } finally {
    actionProxy.invoke = originalInvoke;
    console.error = originalErr;
  }
});

// @terra-test-id docs.workspace.assets.missing-final
test('workspace.assets.upload rejects a missing final attachment result', async () => {
  const errs = [];
  // hygiene-ignore single-use -- Capture the original console method before installing the test stub so teardown restores it.
  const originalErr = console.error;
  console.error = (...args) => errs.push(args);
  try {
    await withUploadAction(
      async () => ({ data: undefined }),
      async () => {
        await assert.rejects(uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'), /Upload failed to return final attachment/);
      },
    );
    assert.equal(errs.length, 0);
  } finally {
    console.error = originalErr;
  }
});
