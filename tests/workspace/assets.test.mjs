/**
 * tests/workspace/assets.test.mjs
 * Chunked asset upload request and failure contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import assert from 'node:assert/strict';
import test from 'node:test';
import { actionProxy } from '../../dist/lib/lib/runtime/action-proxy.js';
import { uploadAssetChunked } from '../../dist/lib/lib/workspace/assets.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

const withUploadAction = async (handler, run) => {
  const original = actionProxy.invoke;
  actionProxy.invoke = handler;
  try {
    return await run();
  } finally {
    actionProxy.invoke = original;
  }
};
const formValues = (form) => Object.fromEntries([...form.entries()]);

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.assets.single-chunk
test('workspace.assets.upload sends one empty file chunk and returns host metadata', async () => {
  const calls = [];
  await withUploadAction(
    async (operation, form) => {
      calls.push({ operation, values: formValues(form), file: form.get('file') });
      return { data: { id: 'asset-1', path: 'images/empty.png', name: 'empty.png' } };
    },
    async () => {
      const file = new File([], 'empty.png', { type: 'image/png' });
      const result = await uploadAssetChunked(file, 'images/empty.png');

      assert.deepEqual(result, { id: 'asset-1', path: 'images/empty.png', name: 'empty.png' });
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
    async (operation, form) => {
      calls.push({ operation, values: formValues(form), file: form.get('file') });
      return {
        data: calls.length === 2 ? { id: 'asset-final', compressedSize: 12 } : { id: 'partial' },
      };
    },
    async () => {
      const file = new File([new Uint8Array(Math.ceil(chunkSize) + 3)], 'diagram.png', {
        type: 'image/png',
      });
      const result = await uploadAssetChunked(file, 'docs/diagram.png', {
        resize: true,
        grayscale: true,
        previewAssetPath: 'preview/diagram.png',
        onProgress: (event) => progress.push(event),
      });

      assert.deepEqual(result, { id: 'asset-final', compressedSize: 12 });
      assert.equal(calls.length, 2);
      assert.deepEqual(
        calls.map(({ operation }) => operation),
        ['write.asset.upload', 'write.asset.upload'],
      );
      assert.deepEqual(
        calls.map(({ values }) => [values.chunkIndex, values.totalChunks]),
        [
          ['0', '2'],
          ['1', '2'],
        ],
      );
      assert.ok(calls.every(({ values }) => values.path === 'docs/diagram.png'));
      assert.ok(calls.every(({ values }) => values.resize === 'true'));
      assert.ok(calls.every(({ values }) => values.grayscale === 'true'));
      assert.ok(calls.every(({ values }) => values.assetPath === 'preview/diagram.png'));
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
  const errors = [];
  const originalError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    await withUploadAction(
      async (operation) => {
        calls.push(operation);
        return { error: { message: 'upload rejected' } };
      },
      async () => {
        const file = new File([new Uint8Array(Math.ceil(0.9 * 1024 * 1024) + 1)], 'large.bin');
        await assert.rejects(uploadAssetChunked(file, 'large.bin'), /upload rejected/);
        assert.deepEqual(calls, ['write.asset.upload']);
        assert.equal(errors.length, 1);
        assert.match(errors[0][0], /Error on chunk 0/);
      },
    );
    assert.deepEqual(calls, ['write.asset.upload']);
  } finally {
    console.error = originalError;
  }
});

// @terra-test-id docs.workspace.assets.action-error-instance
test('workspace.assets.upload preserves native Error messages from the host action', async () => {
  const originalError = console.error;
  const originalInvoke = actionProxy.invoke;
  console.error = () => {};
  actionProxy.invoke = async () => ({ error: new Error('native host failure') });
  try {
    await assert.rejects(
      uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'),
      (error) => error instanceof Error && error.message === 'native host failure',
    );
  } finally {
    actionProxy.invoke = originalInvoke;
    console.error = originalError;
  }
});

// @terra-test-id docs.workspace.assets.action-error-fallback
test('workspace.assets.upload uses a safe fallback for malformed host error messages', async () => {
  const originalError = console.error;
  const originalInvoke = actionProxy.invoke;
  console.error = () => {};
  actionProxy.invoke = async () => ({ error: { message: 42 } });
  try {
    await assert.rejects(
      uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'),
      /Action rejected the payload/,
    );
  } finally {
    actionProxy.invoke = originalInvoke;
    console.error = originalError;
  }
});

// @terra-test-id docs.workspace.assets.missing-final
test('workspace.assets.upload rejects a missing final attachment result', async () => {
  const errors = [];
  const originalError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    await withUploadAction(
      async () => ({ data: undefined }),
      async () => {
        await assert.rejects(
          uploadAssetChunked(new File(['x'], 'x.txt'), 'x.txt'),
          /Upload failed to return final attachment/,
        );
      },
    );
    assert.equal(errors.length, 0);
  } finally {
    console.error = originalError;
  }
});
