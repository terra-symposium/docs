/**
 * config/eslint.config.js
 * Combines the repository ESLint rules for application and test source.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import globals from 'globals';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
export default tseslint.config(
  {
    ignores: [
      '**/.astro/**',
      '**/dist/**',
      '**/.docs/**',
      '**/node_modules/**',
      '**/tests/results/**',
      '**/lib-dist/**',
      '**/site-dist/**',
      '**/test-results/**',
      '**/coverage/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ['**/*.cjs'], languageOptions: { globals: globals.node } },
  { files: ['bin/**/*.mjs', 'site/**/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['scripts/test-support/**/*.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['tests/**/*.mjs', 'tests/**/*.ts', 'tests/**/*.tsx'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  { files: ['site/**/*.tsx'], languageOptions: { globals: globals.browser } },
);
