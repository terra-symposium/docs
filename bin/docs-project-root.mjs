import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function readManifest(directory) {
	try {
		return JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'));
	} catch {
		return undefined;
	}
}

/** Finds the package installation/config root without changing the Markdown content root.
 *
 * @param contentRoot Directory containing docs/ and the repository tree.
 * @param requestedRoot Explicit package root supplied by the caller.
 * @returns Package root used for dependencies and Docs configuration.
 */
export async function resolveDocsProjectRoot(contentRoot, requestedRoot) {
	if (requestedRoot) return resolve(requestedRoot);
	const configRoot = resolve(contentRoot, 'config');
	const [rootManifest, configManifest] = await Promise.all([readManifest(contentRoot), readManifest(configRoot)]);
	if (configManifest?.docs && !rootManifest?.docs) return configRoot;
	if (rootManifest) return contentRoot;
	if (configManifest) return configRoot;
	return contentRoot;
}
