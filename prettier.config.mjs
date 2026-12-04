/**
 * prettier.config.mjs
 * Configures formatting conventions shared by the repository source.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { readFileSync } from 'node:fs';

// DATA
import { URL } from 'node:url';

export default {
  ...JSON.parse(readFileSync(new URL('./config/.prettierrc.json', import.meta.url), 'utf8')),
  overrides: [
    { files: ['**/*.md', '**/*.mdx'], options: { parser: 'mdx', objectWrap: 'collapse' } },
  ],
};
