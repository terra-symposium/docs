import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { resolveDocsProjectRoot } from '../bin/docs-project-root.mjs';

test('uses config package for a repository with a separate content root', async () => {
	const root = await mkdtemp(join(tmpdir(), 'terra-docs-project-root-'));
	try {
		await mkdir(join(root, 'config'));
		await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'workspace-adapter' }));
		await writeFile(join(root, 'config/package.json'), JSON.stringify({ name: 'docs-project', docs: { title: 'Standards' } }));
		assert.equal(await resolveDocsProjectRoot(root), join(root, 'config'));
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

test('keeps a package root that owns Docs configuration', async () => {
	const root = await mkdtemp(join(tmpdir(), 'terra-docs-package-root-'));
	try {
		await mkdir(join(root, 'config'));
		await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'docs-project', docs: { title: 'Docs' } }));
		await writeFile(join(root, 'config/package.json'), JSON.stringify({ name: 'build-config' }));
		assert.equal(await resolveDocsProjectRoot(root), root);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

test('honors an explicit package root', async () => {
	assert.equal(await resolveDocsProjectRoot('/content', '/packages/docs'), '/packages/docs');
});
