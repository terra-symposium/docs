/**
 * src/site/config/astro.config.mjs
 * Configures the generated Docs site, routes, integrations, and development behavior.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { terraErrBoundaryIntegration } from '@terra-symposium/boundaries/astro-integration';
import { basePathRemarkPlugin } from '../base-path-remark-plugin.mjs';
import { createConsumerProject, createProjectExportAliases, resolveConsumerDependency } from '../project-config.mjs';
import { createRequire } from 'node:module';
import { defineConfig } from 'astro/config';
import { dirname, resolve } from 'node:path';
import { docsContentPlugin } from '../docs-content-plugin.mjs';
import { localSourceRebuildPlugin } from '../local-source-rebuild-plugin.mjs';
import { staticAliases } from '../static-aliases.mjs';
import { canonicalDocsRoutes, legacyRedirects } from '../legacy-redirects.mjs';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { unified } from '@astrojs/markdown-remark';

// COMPONENTS
import * as HygieneRegex from '../../lib/regex.mjs';

// DATA
import { DOCS_VITE_OPTIMIZE_DEPS } from '../../../dist/lib/lib/astro.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const packageRoot = fileURLToPath(new URL('../../..', import.meta.url));
const requireFromPackage = createRequire(import.meta.url);
const astroManifestPath = requireFromPackage.resolve('astro/package.json');
const astroManifest = JSON.parse(readFileSync(astroManifestPath, 'utf8'));
const requireFromAstro = createRequire(astroManifestPath);
const docsManifest = JSON.parse(readFileSync(resolve(packageRoot, 'package.json'), 'utf8'));
const projectRoot = process.env.DOCS_ROOT ?? process.cwd();
const site = process.env.DOCS_SITE;
const base = process.env.DOCS_BASE ?? '/';
const consumerProject = createConsumerProject(projectRoot, process.env.DOCS_PACKAGE_ROOT ?? '.');
const consumerRoot = consumerProject.root;
const projectManifest = consumerProject.manifest;
const requireFromProject = consumerProject.require;
const readmeAsIndex = !['index.md', 'index.mdx'].some((f) => existsSync(resolve(projectRoot, 'docs', f))) && existsSync(resolve(projectRoot, 'README.md'));
// hygiene-ignore single-use -- Capture README contents once while loading the site config.
const readmeSrc = readmeAsIndex ? readFileSync(resolve(projectRoot, 'README.md'), 'utf8') : null;
// hygiene-ignore single-use -- Keep the explicit Docs block allowlist separate from its validation loop.
const blockSectionIds = [
  'frontmatter',
  'lists-and-links',
  'code',
  'tables',
  'diagrams',
  'tabs',
  'accordions',
  'asides',
  'images',
  'math',
  'embeds-and-custom-blocks',
  'custom-blocks',
  'quiz',
  'typescript-docs',
];
// hygiene-ignore single-use -- Keep legacy consumer routes grouped as one redirect policy list.
const movedConsumerPagePaths = [
  '0-installation/0-getting-started',
  '1-authoring/0-tree',
  '1-authoring/1-leaf',
  '1-authoring/2-blocks',
  '1-authoring/3-tasks',
  '2-audience-profiles/0-product',
  '2-audience-profiles/1-consumer',
  '2-audience-profiles/2-developer',
  '2-audience-profiles/3-university',
];
const movedDeveloperPagePaths = [
  '',
  '0-repository/0-overview',
  '0-repository/1-root-files',
  '0-repository/2-bin',
  '0-repository/3-config',
  '0-repository/4-docs',
  '1-implementation/0-packages',
  '1-implementation/1-scripts',
  '1-implementation/2-site',
  '1-implementation/3-src',
  '3-component/0-host-integration',
  '3-component/1-api-reference',
  '3-component/2-styling',
  '4-fixture/0-fixtures',
  '4-fixture/1-all-blocks',
  '4-fixture/2-code',
  '4-fixture/3-controls',
  '4-fixture/4-data-table',
  '4-fixture/5-nodes',
  '5-agent-tooling/0-css-compact',
  '5-agent-tooling/1-skill-authoring',
  '5-agent-tooling/2-tree-hygiene',
  '5-agent-tooling/4-tree-hygiene-guide',
];
const mergedDeveloperPagePaths = movedDeveloperPagePaths.filter((p) => p.startsWith('0-repository/') || p.startsWith('1-implementation/'));
/**
 * Resolves a moved legacy developer route, including consolidated README sections.
 *
 * @param path Relative legacy developer route.
 *
 * @return Its canonical destination.
 */
const developerDest = (path) => {
  if (path === '') return '/1-developer/0-overview/0-overview';
  if (path === '0-repository/3-config') return '/#configuration';
  if (path === '1-implementation/1-scripts') return '/#checks';
  if (mergedDeveloperPagePaths.includes(path)) return '/#repo';
  return migratedDeveloperDest(
    `/1-developer/${
      {
        '3-component/0-host-integration': '0-components/0-applications',
        '3-component/1-api-reference': '0-components/1-api-reference',
        '3-component/2-styling': '3-styles/0-styling',
        '4-fixture/0-fixtures': '1-components/3-blocks',
        '4-fixture/1-all-blocks': '1-components/3-blocks',
        '4-fixture/2-code': '1-components/2-blocks/02-code',
        '4-fixture/3-controls': '1-components/3-blocks',
        '4-fixture/4-data-table': '1-components/2-blocks/04-data-table',
        '4-fixture/5-nodes': '1-components/2-blocks/12-nodes',
        '5-agent-tooling/0-css-compact': '2-maintenance/0-css-compact',
        '5-agent-tooling/1-skill-authoring': '2-maintenance/1-skill-authoring',
        '5-agent-tooling/2-tree-hygiene': '2-maintenance/2-tree-hygiene',
        '5-agent-tooling/4-tree-hygiene-guide': '2-maintenance/4-tree-hygiene-guide',
      }[path] ?? path
    }`,
  );
};

/**
 * Maps intermediate developer routes to current component and overview paths.
 *
 * @param tgt Intermediate developer route.
 *
 * @return Canonical developer route or unchanged external destination.
 */
const migratedDeveloperDest = (tgt) => {
  if (!tgt.startsWith('/1-developer/')) return tgt;
  const path = tgt.slice('/1-developer/'.length);
  return `/1-developer/${
    {
      '0-components/0-applications': '0-overview/0-overview',
      '0-components/0-host-integration': '0-overview/0-overview',
      '0-components/1-api-reference': '1-components/0-workspace',
      '0-components/1-editor': '1-components/1-editor',
      '0-components/2-blocks': '1-components/3-blocks',
      '2-blocks/00-choose-a-block': '1-components/3-blocks',
      '2-blocks/00-blocks': '1-components/3-blocks',
      '2-blocks/01-prose': '1-components/2-blocks/13-prose',
      '2-blocks/02-headings': '1-components/2-blocks/07-headings',
      '2-blocks/03-lists': '1-components/2-blocks/10-lists',
      '2-blocks/04-quotes': '1-components/2-blocks/15-quotes',
      '2-blocks/05-links': '1-components/2-blocks/09-links',
      '2-blocks/06-tables': '1-components/2-blocks/17-tables',
      '2-blocks/07-callouts': '1-components/2-blocks/01-callouts',
      '2-blocks/08-code': '1-components/2-blocks/02-code',
      '2-blocks/09-images': '1-components/2-blocks/08-images',
      '2-blocks/10-embeds': '1-components/2-blocks/05-embeds',
      '2-blocks/11-math': '1-components/2-blocks/11-math',
      '2-blocks/12-nodes': '1-components/2-blocks/12-nodes',
      '2-blocks/13-quizzes': '1-components/2-blocks/14-quizzes',
      '2-blocks/14-raw': '1-components/2-blocks/16-raw',
      '2-blocks/15-typescript-references': '1-components/2-blocks/19-typescript-references',
      '2-blocks/16-tabs': '1-components/2-blocks/18-tabs',
      '2-blocks/17-accordions': '1-components/2-blocks/00-accordions',
      '2-blocks/18-custom-blocks': '1-components/2-blocks/03-custom-blocks',
      '2-blocks/19-guidance': '1-components/2-blocks/06-guidance',
      '0-components/3-workspace': '1-components/0-workspace',
      '0-components/2-technical-review': '0-overview/0-overview',
      '1-lib/0-format-and-conversion': '1-components/1-editor',
      '1-lib/1-workspace-and-contracts': '1-components/0-workspace',
      '1-lib/2-runtime-and-flow': '1-components/4-runtime',
      '1-lib/3-callables': '0-overview/0-overview',
      '2-site/0-catalog-and-routes': '1-components/0-workspace',
      '2-site/1-rendering-and-build': '0-overview/2-site',
      '2-site/2-callables': '0-overview/2-site',
      '3-styles/0-styling': '0-overview/1-styling',
      '3-styles/1-tokens-and-prose': '0-overview/1-styling',
      '4-cli-and-sources/0-commands-and-config': '0-overview/3-cli-and-sources',
      '4-cli-and-sources/1-postgres-and-transfer': '0-overview/3-cli-and-sources',
      '4-cli-and-sources/2-callables': '0-overview/3-cli-and-sources',
      '0-components/4-callables': '1-components/1-editor',
      '1-components/2-markdown': '1-components/1-editor',
      '1-components/5-export-dialog': '1-components/0-workspace',
      '1-components/6-site-layout': '1-components/0-workspace',
    }[path] ??
    path
      .replace(/^5-verification\//, '3-verification/')
      .replace(/^6-maintenance\//, '2-maintenance/')
      .replace(/^4-maintenance\//, '2-maintenance/')
  }`;
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep consumer export-map resolution separate from Astro runtime and package dependency aliases.
/**
 * Creates Vite aliases for package entry points declared by the consuming project's exports map.
 *
 * @return Alias records for concrete and wildcard project exports that target local files.
 */
function packageExportAliases() {
  return createProjectExportAliases(projectManifest, consumerRoot);
}

// hygiene-ignore single-use -- Styling may be absent from a consumer, so its optional alias has its own failure boundary.
/**
 * Use the consumer's Styling installation when it provides one.
 *
 * @return The Styling alias, or an empty list when the consumer has no installation.
 */
function stylingAlias() {
  const aliases = [
    {
      find: /^@terra-symposium\/styling\/brand-kit$/,
      replacement: fileURLToPath(import.meta.resolve('@terra-symposium/styling/brand-kit')),
    },
  ];
  try {
    return [
      {
        find: /^@terra-symposium\/styling$/,
        replacement: requireFromProject.resolve('@terra-symposium/styling'),
      },
      ...aliases,
    ];
  } catch {
    return aliases;
  }
}

// hygiene-ignore single-use -- Keep React runtime alias construction separate from Astro's alias setup.
/**
 * Resolves browser React imports to the same package installation used by the Docs SSR renderer.
 *
 * @return Vite aliases for the Docs React runtime and public subpaths.
 */
function reactAliases() {
  return ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client', 'react-dom/server', 'react/compiler-runtime'].map((s) => ({
    find: new RegExp(`^${s.replace(HygieneRegex.REGEX_G_REGEX_9(), '\\$&')}$`),
    replacement: requireFromPackage.resolve(s),
    customResolver(src, importer, opts) {
      if (opts?.ssr) return null;
      return requireFromPackage.resolve(s);
    },
  }));
}

// hygiene-ignore single-use -- Astro internal runtime aliases follow a different package contract from consumer aliases.
/**
 * Resolves Astro's internal MDX runtime and public non-wildcard exports from the Docs installation.
 *
 * @return Vite alias records that keep Astro imports on the package's compatible runtime.
 */
function astroPackageExportAliases() {
  return [
    {
      // Astro's MDX renderer imports this internal runtime path, which Astro
      // does not expose through package exports. Resolve it from Docs' Astro.
      find: /^astro\/runtime\/(.+)$/,
      replacement: resolve(dirname(astroManifestPath), 'dist/runtime/$1'),
    },
    {
      // astro:assets imports Image.astro through this wildcard export.
      find: /^astro\/components\/(.+)$/,
      replacement: resolve(dirname(astroManifestPath), 'components/$1'),
    },
    ...Object.keys(astroManifest.exports)
      .filter((k) => k.startsWith('./') && !k.includes('*'))
      .map((k) => {
        const specifier = `astro${k.slice(1)}`;
        return {
          find: new RegExp(`^${specifier.replace(HygieneRegex.REGEX_G_REGEX_9(), '\\$&')}$`),
          replacement: requireFromPackage.resolve(specifier),
        };
      }),
  ];
}

// hygiene-ignore single-use -- Keep Astro optimizer dependency resolution apart from Docs and Styling dependency graphs.
/**
 * Resolves Astro's optimizer dependencies from the consumer or the Astro installation used by Docs.
 *
 * @return Vite aliases for Astro's direct dependencies used by its client optimizer.
 */
function astroDependencyAliases() {
  return Object.keys(astroManifest.dependencies ?? {}).flatMap((n) => {
    try {
      const entry = resolveConsumerDependency(requireFromProject, requireFromAstro, n);
      if (!isEsmDependencyEntry(entry)) return [];
      return [
        {
          find: new RegExp(`^${n.replace(HygieneRegex.REGEX_G_REGEX_9(), '\\$&')}$`),
          replacement: entry,
        },
      ];
    } catch {
      return [];
    }
  });
}

/**
 * Checks whether a Node-resolved dependency entry is an ES module suitable for a Vite alias.
 *
 * `require.resolve()` selects a package's CommonJS entry when it has conditional exports. Aliasing
 * that file bypasses Vite's package resolution and makes the SSR module runner evaluate `require()`
 * inside ESM. Leave CommonJS entries as package imports so Vite and Node retain their interop path.
 *
 * @param entry Resolved dependency entry selected by the consumer-first package resolver.
 *
 * @returns Whether the entry is an ES module file.
 */
function isEsmDependencyEntry(entry) {
  if (/\.mjs$/i.test(entry)) return true;
  if (/\.cjs$/i.test(entry)) return false;
  let dir = dirname(entry);
  while (dir !== resolve(dir, '..')) {
    try {
      return JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8')).type === 'module';
    } catch {
      dir = resolve(dir, '..');
    }
  }
  return false;
}

/**
 * Finds the package manifest owning a resolved entry by walking parent directories.
 *
 * @param name Expected package name used to confirm the owning manifest.
 * @param resolver Module resolver whose installation tree should be searched.
 *
 * @return The matching package manifest, or `null` when resolution or lookup fails.
 */
function dependencyManifest(name, resolver = requireFromPackage) {
  let entry;
  try {
    entry = resolver.resolve(name);
  } catch {
    return null;
  }
  let dir = resolve(entry, '..');
  while (dir !== resolve(dir, '..')) {
    try {
      const manifest = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'));
      if (manifest.name === name) return manifest;
    } catch {
      // Keep walking through package subdirectories until the owning manifest is found.
    }
    dir = resolve(dir, '..');
  }
  return null;
}

// hygiene-ignore single-use -- Docs package subpath aliases require their own export-map and ESM validation pass.
/**
 * Creates Vite aliases for Docs runtime dependencies and their concrete exported subpaths.
 *
 * @return Alias records resolved from the Docs package installation.
 */
function packageDependencyAliases() {
  return Object.keys(docsManifest.dependencies ?? {})
    .filter((n) => n !== 'astro' && n !== 'react' && n !== 'react-dom')
    .flatMap((n) => {
      const manifest = dependencyManifest(n);
      if (!manifest) return [];
      return [
        n,
        ...Object.keys(manifest.exports ?? {})
          .filter((k) => k.startsWith('./') && !k.includes('*'))
          .map((k) => `${n}${k.slice(1)}`),
      ].flatMap((s) => {
        try {
          const entry = requireFromPackage.resolve(s);
          if (!isEsmDependencyEntry(entry)) return [];
          return [
            {
              find: new RegExp(`^${s.replace(HygieneRegex.REGEX_G_REGEX_9(), '\\$&')}$`),
              replacement: entry,
            },
          ];
        } catch {
          return [];
        }
      });
    });
}

// hygiene-ignore single-use -- Align Styling dependencies with the Docs runtime as a distinct deduplication pass.
/**
 * Resolves Styling dependencies from the Docs installation so its components share the same runtime packages.
 *
 * @return Alias records for the styling package's non-React peer dependencies.
 */
function stylingDependencyAliases() {
  const stylingManifest = projectManifest.name === '@terra-symposium/styling' ? projectManifest : dependencyManifest('@terra-symposium/styling', requireFromProject);
  if (!stylingManifest) return [];
  return Object.keys(stylingManifest.dependencies ?? {})
    .filter((n) => n !== 'react' && n !== 'react-dom' && (n.includes('react') || ['cmdk', 'vaul'].includes(n)))
    .flatMap((n) => {
      const manifest = dependencyManifest(n, requireFromPackage);
      if (!manifest) return [];
      return [
        n,
        ...Object.keys(manifest.exports ?? {})
          .filter((k) => k.startsWith('./') && !k.includes('*'))
          .map((k) => `${n}${k.slice(1)}`),
      ].flatMap((s) => {
        try {
          const entry = requireFromPackage.resolve(s);
          if (!isEsmDependencyEntry(entry)) return [];
          return [
            {
              find: new RegExp(`^${s.replace(HygieneRegex.REGEX_G_REGEX_9(), '\\$&')}$`),
              replacement: entry,
            },
          ];
        } catch {
          return [];
        }
      });
    });
}

// hygiene-ignore single-use -- The 404 route registration must stay an independent Astro integration with its override check.
/**
 * Register the one Docs-owned 404 route for every generated Docs site.
 *
 * @returns {import('astro').AstroIntegration} Integration that reserves and injects the 404 route.
 */
function docsNotFoundRoute() {
  return {
    name: 'terra-docs-not-found',
    hooks: {
      'astro:config:setup': ({ config: cfg, injectRoute }) => {
        for (const ext of ['astro', 'md', 'mdx']) {
          const override = fileURLToPath(new URL(`pages/404.${ext}`, cfg.srcDir));
          if (existsSync(override)) throw new Error(`Docs owns the 404 route; remove the host override: ${override}`);
        }
        injectRoute({
          pattern: '/404',
          entrypoint: fileURLToPath(new URL('../src/routes/404.astro', import.meta.url)),
        });
      },
    },
  };
}

export default defineConfig({
  root: consumerRoot,
  srcDir: resolve(packageRoot, 'src/site/src'),
  publicDir: resolve(consumerRoot, 'dist/public'),
  outDir: resolve(projectRoot, process.env.DOCS_OUT ?? 'dist/docs'),
  ...(site ? { site } : {}),
  base,
  devToolbar: { enabled: false },
  build: { format: 'directory' },
  redirects: legacyRedirects(
    [
      ...['/developer/component/blocks', '/1-developer/1-component', '/1-developer/1-component/1-api-reference', '/1-developer/3-component/1-api-reference'].map((from) => [
        from,
        migratedDeveloperDest('/1-developer/0-components/1-api-reference') + '/',
      ]),
      ...['0-syntax', '1-syntax', '2-blocks'].map((section) => [`/consumer/1-usage/${section}/prose`, `/0-consumer/1-authoring/2-blocks/#prose-and-headings`]),
      ...Object.entries({
        '3-component/0-host-integration': '0-components/0-applications',
        '1-components/2-markdown': '1-components/1-editor',
        '1-components/5-export-dialog': '1-components/0-workspace',
        '1-components/6-site-layout': '1-components/0-workspace',
        '3-component/2-styling': '3-styles/0-styling',
        '3-component/3-technical-review': '0-components/0-applications',
        '4-fixture/0-fixtures': '1-components/3-blocks',
        '4-fixture/1-all-blocks': '1-components/3-blocks',
        '4-fixture/2-code': '1-components/2-blocks/02-code',
        '4-fixture/3-controls': '1-components/3-blocks',
        '4-fixture/4-data-table': '1-components/2-blocks/04-data-table',
        '4-fixture/5-nodes': '1-components/2-blocks/12-nodes',
        '5-agent-tooling/0-css-compact': '2-maintenance/0-css-compact',
        '5-agent-tooling/1-skill-authoring': '2-maintenance/1-skill-authoring',
        '5-agent-tooling/2-tree-hygiene': '2-maintenance/2-tree-hygiene',
        '5-agent-tooling/3-readme': '2-maintenance/3-readme',
        '5-agent-tooling/4-tree-hygiene-guide': '2-maintenance/4-tree-hygiene-guide',
      }).map(([f, t]) => [`/1-developer/${f}`, `/1-developer/${t}`]),
      ...movedConsumerPagePaths.flatMap((p) =>
        [
          [`/1-consumer/${p}`, `/0-consumer/${p}`],
          [`/2-consumer/${p}`, `/0-consumer/${p}`],
          ...[
            '0-components/0-applications',
            '0-components/1-editor',
            '0-components/2-blocks',
            '0-components/3-workspace',
            '0-components/4-callables',
            '1-lib/0-format-and-conversion',
            '1-lib/1-workspace-and-contracts',
            '1-lib/2-runtime-and-flow',
            '1-lib/3-callables',
            '2-site/0-catalog-and-routes',
            '2-site/1-rendering-and-build',
            '2-site/2-callables',
            '3-styles/0-styling',
            '3-styles/1-tokens-and-prose',
            '4-cli-and-sources/0-commands-and-config',
            '4-cli-and-sources/1-postgres-and-transfer',
            '4-cli-and-sources/2-callables',
          ].map((p) => [`/1-developer/${p}`, migratedDeveloperDest(`/1-developer/${p}`)]),
        ].map(([f, t]) => [f, migratedDeveloperDest(t)]),
      ),
      ...movedDeveloperPagePaths.flatMap((p) => [
        [`/2-developer/${p}`, developerDest(p)],
        [`/3-developer/${p}`, developerDest(p)],
      ]),
      ...mergedDeveloperPagePaths.map((p) => [`/1-developer/${p}`, developerDest(p)]),
      ['/1-developer/2-blocks/00-blocks', '/1-developer/1-components/3-blocks'],
      ['/1-developer/1-components/2-blocks', '/1-developer/1-components/3-blocks'],
      ['/1-developer/1-components/2-blocks/accordions', '/1-developer/1-components/2-blocks/00-accordions'],
      ['/1-developer/1-components/2-blocks/callouts', '/1-developer/1-components/2-blocks/01-callouts'],
      ['/1-developer/1-components/2-blocks/code', '/1-developer/1-components/2-blocks/02-code'],
      ['/1-developer/1-components/2-blocks/custom-blocks', '/1-developer/1-components/2-blocks/03-custom-blocks'],
      ['/1-developer/1-components/2-blocks/embeds', '/1-developer/1-components/2-blocks/05-embeds'],
      ['/1-developer/1-components/2-blocks/guidance', '/1-developer/1-components/2-blocks/06-guidance'],
      ['/1-developer/1-components/2-blocks/headings', '/1-developer/1-components/2-blocks/07-headings'],
      ['/1-developer/1-components/2-blocks/images', '/1-developer/1-components/2-blocks/08-images'],
      ['/1-developer/1-components/2-blocks/links', '/1-developer/1-components/2-blocks/09-links'],
      ['/1-developer/1-components/2-blocks/lists', '/1-developer/1-components/2-blocks/10-lists'],
      ['/1-developer/1-components/2-blocks/math', '/1-developer/1-components/2-blocks/11-math'],
      ['/1-developer/1-components/2-blocks/nodes', '/1-developer/1-components/2-blocks/12-nodes'],
      ['/1-developer/1-components/2-blocks/prose', '/1-developer/1-components/2-blocks/13-prose'],
      ['/1-developer/1-components/2-blocks/quizzes', '/1-developer/1-components/2-blocks/14-quizzes'],
      ['/1-developer/1-components/2-blocks/quotes', '/1-developer/1-components/2-blocks/15-quotes'],
      ['/1-developer/1-components/2-blocks/raw', '/1-developer/1-components/2-blocks/16-raw'],
      ['/1-developer/1-components/2-blocks/tables', '/1-developer/1-components/2-blocks/17-tables'],
      ['/1-developer/1-components/2-blocks/tabs', '/1-developer/1-components/2-blocks/18-tabs'],
      ['/1-developer/1-components/2-blocks/typescript-references', '/1-developer/1-components/2-blocks/19-typescript-references'],
      ['/1-developer/1-components/2-blocks/data-table', '/1-developer/1-components/2-blocks/04-data-table'],
      ['/1-developer/1-components/3-runtime', '/1-developer/1-components/4-runtime'],
      ['/1-developer/1-components/3-navigation', '/1-developer/1-components/0-workspace'],
      ['/1-developer/1-components/4-data-table', '/1-developer/1-components/2-blocks/04-data-table'],
      ['/1-developer/1-components/1-workspace', '/1-developer/1-components/0-workspace'],
      ['/1-developer/1-components/0-editor', '/1-developer/1-components/1-editor'],
      ['/1-developer/1-components/3-datatable', '/1-developer/1-components/2-blocks/04-data-table'],
      ['/1-developer/2-maintenance/6-callables', '/1-developer/2-maintenance/6-build-and-checks'],
      ...['0-css-compact', '1-skill-authoring', '2-tree-hygiene', '3-readme', '4-tree-hygiene-guide', '5-scripts-and-releases'].flatMap((l) => [
        [`/1-developer/4-maintenance/${l}`, `/1-developer/2-maintenance/${l}`],
        [`/1-developer/6-maintenance/${l}`, `/1-developer/2-maintenance/${l}`],
      ]),
      ['/1-developer/6-maintenance/3-readme/0-readme-template', '/1-developer/2-maintenance/3-readme/0-readme-template'],
      ['/1-developer/3-verification/0-fixtures', '/1-developer/1-components/3-blocks'],
      ['/1-developer/3-verification/6-tests-and-harnesses', '/#checks'],
      ['/1-developer/2-blocks/00-choose-a-block', '/1-developer/1-components/3-blocks'],
      ['/1-developer/2-blocks/01-prose', '/1-developer/1-components/2-blocks/13-prose'],
      ['/1-developer/2-blocks/02-headings', '/1-developer/1-components/2-blocks/07-headings'],
      ['/1-developer/2-blocks/03-lists', '/1-developer/1-components/2-blocks/10-lists'],
      ['/1-developer/2-blocks/04-quotes', '/1-developer/1-components/2-blocks/15-quotes'],
      ['/1-developer/2-blocks/05-links', '/1-developer/1-components/2-blocks/09-links'],
      ['/1-developer/2-blocks/06-tables', '/1-developer/1-components/2-blocks/17-tables'],
      ['/1-developer/2-blocks/07-callouts', '/1-developer/1-components/2-blocks/01-callouts'],
      ['/1-developer/2-blocks/08-code', '/1-developer/1-components/2-blocks/02-code'],
      ['/1-developer/2-blocks/09-images', '/1-developer/1-components/2-blocks/08-images'],
      ['/1-developer/2-blocks/10-embeds', '/1-developer/1-components/2-blocks/05-embeds'],
      ['/1-developer/2-blocks/11-math', '/1-developer/1-components/2-blocks/11-math'],
      ['/1-developer/2-blocks/12-nodes', '/1-developer/1-components/2-blocks/12-nodes'],
      ['/1-developer/2-blocks/13-quizzes', '/1-developer/1-components/2-blocks/14-quizzes'],
      ['/1-developer/2-blocks/14-raw', '/1-developer/1-components/2-blocks/16-raw'],
      ['/1-developer/2-blocks/15-typescript-references', '/1-developer/1-components/2-blocks/19-typescript-references'],
      ['/1-developer/2-blocks/16-tabs', '/1-developer/1-components/2-blocks/18-tabs'],
      ['/1-developer/2-blocks/17-accordions', '/1-developer/1-components/2-blocks/00-accordions'],
      ['/1-developer/2-blocks/18-custom-blocks', '/1-developer/1-components/2-blocks/03-custom-blocks'],
      ['/1-developer/2-blocks/19-guidance', '/1-developer/1-components/2-blocks/06-guidance'],
      ['/1-developer/0-components/2-technical-review', '/1-developer/0-components/0-applications'],
      ['/1-developer/0-components/0-host-integration', '/1-developer/0-components/0-applications'],
      ['/developer', '/1-developer/0-overview/0-overview'],
      ['/developer/index', '/1-developer/0-components/0-applications'],
      ['/developer/agent-tooling/css-compact', '/1-developer/2-maintenance/0-css-compact'],
      ['/developer/agent-tooling/skill-authoring', '/1-developer/2-maintenance/1-skill-authoring'],
      ['/developer/agent-tooling/tree-hygiene', '/1-developer/2-maintenance/2-tree-hygiene'],
      ['/developer/agent-tooling/tree-hygiene-guide', '/1-developer/2-maintenance/4-tree-hygiene-guide'],
      ['/developer/component/host-integration', '/1-developer/0-components/0-applications'],
      ['/developer/component/styling', '/1-developer/3-styles/0-styling'],
      ['/developer/fixture/all-blocks', '/1-developer/1-components/3-blocks'],
      ['/developer/fixture/code', '/1-developer/1-components/2-blocks/02-code'],
      ['/developer/fixture/controls', '/1-developer/1-components/3-blocks'],
      ['/developer/fixture/data-table', '/1-developer/1-components/2-blocks/04-data-table'],
      ['/developer/fixture/nodes', '/1-developer/1-components/2-blocks/12-nodes'],
      ['/developer/repository/consumers', '/#repo'],
      ['/developer/repository/content-migration', '/#content-migration'],
      ['/developer/repository/development', '/#repo'],
      ['/developer/repository/release-and-upgrades', '/#release-and-upgrades'],
      ['/developer/repository/testing', '/#checks'],
      ['/1-developer/2-lifecycle/0-template', '/#starter-template'],
      ['/1-developer/2-lifecycle/1-tests', '/#checks'],
      ['/1-developer/2-lifecycle/2-release-and-upgrades', '/#release-and-upgrades'],
      ['/1-developer/2-lifecycle/3-content-migration', '/#content-migration'],
      ['/developer/scripts', '/#checks'],
      ['/1-developer/0-agent-tooling', '/1-developer/2-maintenance/1-skill-authoring'],
      ['/1-developer/2-fixture', '/1-developer/1-components/3-blocks'],
      ['/1-developer/3-agent-tooling', '/1-developer/2-maintenance/1-skill-authoring'],
      ['/1-developer/0-repository/01-root-files', '/#repo'],
      ['/1-developer/0-repository/02-bin', '/#repo'],
      ['/1-developer/0-repository/03-config', '/#configuration'],
      ['/1-developer/0-repository/04-docs', '/#repo'],
      ['/1-developer/0-repository/06-scripts', '/#checks'],
      ['/1-developer/0-repository/07-site', '/#repo'],
      ['/1-developer/0-repository/08-src', '/#repo'],
      ['/1-developer/0-repository/09-template', '/#starter-template'],
      ['/1-developer/0-repository/1-foundation/0-root-files', '/#repo'],
      ['/1-developer/0-repository/1-foundation/1-bin', '/#repo'],
      ['/1-developer/0-repository/1-foundation/2-config', '/#configuration'],
      ['/1-developer/0-repository/1-foundation/3-docs', '/#repo'],
      ['/1-developer/0-repository/1-foundation/4-packages', '/#repo'],
      ['/1-developer/0-repository/2-runtime/0-scripts', '/#checks'],
      ['/1-developer/0-repository/2-runtime/1-site', '/#repo'],
      ['/1-developer/0-repository/2-runtime/2-src', '/#repo'],
      ['/1-developer/0-repository/3-lifecycle/0-template', '/#starter-template'],
      ['/1-developer/0-repository/3-lifecycle/1-testing', '/#checks'],
      ['/1-developer/0-repository/3-lifecycle/2-release-and-upgrades', '/#release-and-upgrades'],
      ['/1-developer/0-repository/3-lifecycle/3-content-migration', '/#content-migration'],
      ['/1-developer/1-component/0-host-integration', '/1-developer/0-components/0-applications'],
      ['/1-developer/1-component/2-styling', '/1-developer/3-styles/0-styling'],
      ['/1-developer/2-fixture/0-fixtures', '/1-developer/1-components/3-blocks'],
      ['/1-developer/2-fixture/1-all-blocks', '/1-developer/1-components/3-blocks'],
      ['/1-developer/2-fixture/2-code', '/1-developer/1-components/2-blocks/02-code'],
      ['/1-developer/2-fixture/3-controls', '/1-developer/1-components/3-blocks'],
      ['/1-developer/2-fixture/4-data-table', '/1-developer/1-components/2-blocks/04-data-table'],
      ['/1-developer/2-fixture/5-nodes', '/1-developer/1-components/2-blocks/12-nodes'],
      ['/1-developer/3-agent-tooling/0-css-compact', '/1-developer/2-maintenance/0-css-compact'],
      ['/1-developer/3-agent-tooling/1-skill-authoring', '/1-developer/2-maintenance/1-skill-authoring'],
      ['/1-developer/3-agent-tooling/2-tree-hygiene', '/1-developer/2-maintenance/2-tree-hygiene'],
      ['/1-developer/3-agent-tooling/3-tree-hygiene-guide', '/1-developer/2-maintenance/4-tree-hygiene-guide'],
      ['/1-developer/4-repository-map', '/#repo'],
      ['/1-developer/4-repository-map/index', '/#repo'],
      ['/1-developer/4-repository-map/00-root', '/#repo'],
      ['/1-developer/4-repository-map/01-bin', '/#repo'],
      ['/1-developer/4-repository-map/02-config', '/#configuration'],
      ['/1-developer/4-repository-map/03-docs', '/#repo'],
      ['/1-developer/4-repository-map/04-packages', '/#repo'],
      ['/1-developer/4-repository-map/05-scripts', '/#checks'],
      ['/1-developer/4-repository-map/06-site', '/#repo'],
      ['/1-developer/4-repository-map/07-src', '/#repo'],
      ['/1-developer/4-repository-map/08-template', '/#starter-template'],
      ['/1-developer/4-repository-map/09-tests', '/#checks'],
      ['/0-installation/getting-started', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/0-getting-started', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/configuration', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/1-configuration', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/storage', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/2-storage', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/component', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/3-component', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/deploy', '/0-consumer/0-installation/0-getting-started'],
      ['/0-installation/4-deploy', '/0-consumer/0-installation/0-getting-started'],
      ['/1-consumer/0-configuration/0-install', '/0-consumer/0-installation/0-getting-started'],
      ['/2-consumer/0-configuration/0-install', '/0-consumer/0-installation/0-getting-started'],
      ['/consumer/0-configuration/0-install', '/0-consumer/0-installation/0-getting-started'],
      ['/2-consumer/1-usage/0-tree', '/0-consumer/1-authoring/0-tree'],
      ['/2-consumer/1-usage/1-leaf', '/0-consumer/1-authoring/1-leaf'],
      ['/2-consumer/1-usage/2-blocks', '/0-consumer/1-authoring/2-blocks'],
      ['/2-consumer/1-usage/3-tasks', '/0-consumer/1-authoring/3-tasks'],
      ['/consumer/1-usage/2-tree-handling', '/0-consumer/1-authoring/0-tree'],
      ['/consumer/1-usage/1-authoring', '/0-consumer/1-authoring/1-leaf'],
      ['/consumer/1-usage/0-authoring', '/0-consumer/1-authoring/1-leaf'],
      ['/consumer/1-usage/3-posterity', '/0-consumer/1-authoring/1-leaf'],
      ['/consumer/1-usage/4-validation', '/0-consumer/1-authoring/1-leaf'],
      ['/consumer/1-usage/0-syntax', '/0-consumer/1-authoring/2-blocks'],
      ['/consumer/1-usage/1-syntax', '/0-consumer/1-authoring/2-blocks'],
      ...blockSectionIds.flatMap((id) =>
        ['0-syntax', '1-syntax', '2-blocks'].map((p) => [`/consumer/1-usage/${p}/${id}`, `/0-consumer/1-authoring/2-blocks/#${id === 'embeds-and-custom-blocks' ? 'embeds' : id}`]),
      ),
      ['/consumer/0-configuration/1-component', '/0-consumer/0-installation/0-getting-started'],
      ['/consumer/0-configuration/1-configure', '/0-consumer/0-installation/0-getting-started'],
    ],
    canonicalDocsRoutes(projectRoot),
    base,
  ),
  integrations: [terraErrBoundaryIntegration(), docsNotFoundRoute(), react(), mdx(), staticAliases(projectManifest.docs?.staticAliases)],
  markdown: { processor: unified({ remarkPlugins: [[basePathRemarkPlugin, { base }]] }) },
  vite: {
    define: {
      __DOCS_README_SOURCE__: JSON.stringify(readmeSrc),
    },
    plugins: [
      {
        name: 'docs-readme-index-live-reload',
        /**
         * Restarts the dev server when the README-backed site index changes.
         *
         * @param server - Vite development server to watch and restart.
         */
        configureServer(server) {
          if (!readmeAsIndex) return;
          const readmePath = resolve(projectRoot, 'README.md');
          let timer;
          const restartForReadme = (file) => {
            if (resolve(projectRoot, file) !== readmePath) return;
            clearTimeout(timer);
            timer = setTimeout(() => {
              server.restart().catch((err) => server.config.logger.error(err));
            }, 150);
          };
          server.watcher.add(readmePath);
          server.watcher.on('change', restartForReadme);
          server.watcher.on('add', restartForReadme);
          server.watcher.on('unlink', restartForReadme);
          server.httpServer?.once('close', () => clearTimeout(timer));
        },
      },
      {
        name: 'docs-react-jsx-ssr-interop',
        enforce: 'pre',
        /**
         * Resolves React runtime imports to the matching browser or SSR adapters.
         *
         * @param src - Imported module specifier.
         * @param _importer - Module requesting the import, when known.
         * @param opts - Vite resolver options, including the SSR flag.
         *
         * @return Adapter path when this plugin handles the import, otherwise `null`.
         */
        resolveId(src, _importer, opts) {
          const specifier = src
            .split('?')[0]
            .replace(/^.*\/node_modules\//, '')
            .replace(/\.js$/, '')
            .replace(/\/index$/, '');
          if (specifier === 'react-dom/client' && opts?.ssr) return fileURLToPath(new URL('../ssr/react-dom-client.mjs', import.meta.url));
          if (!opts?.ssr) {
            // Let Vite's explicit optimizer entry convert React's CommonJS
            // compiler runtime into the named `c` export used by compiled components.
            if (specifier === 'react/compiler-runtime') return null;
            if (['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client', 'react-dom/server'].includes(specifier)) return requireFromPackage.resolve(specifier);
            return null;
          }
          if (specifier === 'react') return fileURLToPath(new URL('../ssr/react-runtime.mjs', import.meta.url));
          if (specifier === 'react-dom') return fileURLToPath(new URL('../ssr/react-dom.mjs', import.meta.url));
          if (specifier === 'react-dom/server') return fileURLToPath(new URL('../ssr/react-dom-server.mjs', import.meta.url));
          if (specifier === 'react-dom/client') return fileURLToPath(new URL('../ssr/react-dom-client.mjs', import.meta.url));
          if (specifier === 'react/jsx-runtime') return fileURLToPath(new URL('../ssr/react-jsx-runtime.mjs', import.meta.url));
          if (specifier === 'react/jsx-dev-runtime') return fileURLToPath(new URL('../ssr/react-jsx-dev-runtime.mjs', import.meta.url));
          if (specifier === 'react/compiler-runtime') return fileURLToPath(new URL('../ssr/react-compiler-runtime.mjs', import.meta.url));
          return null;
        },
      },
      docsContentPlugin({ root: projectRoot, base, packageRoot }),
      ...(resolve(consumerRoot) === resolve(packageRoot) ? [localSourceRebuildPlugin({ root: packageRoot })] : []),
    ],
    optimizeDeps: {
      force: true,
      include: [...DOCS_VITE_OPTIMIZE_DEPS, 'react/compiler-runtime'],
      exclude: ['react', 'react-dom'],
    },
    resolve: {
      // Astro's virtual build entries are resolved from the consumer project
      // root. Consumers only need the Docs package, so map Astro's exported
      // subpaths to the installation shipped with Docs.
      alias: [
        ...stylingAlias(),
        ...reactAliases(),
        ...packageExportAliases(),
        ...createProjectExportAliases(docsManifest, packageRoot),
        ...astroPackageExportAliases(),
        ...astroDependencyAliases(),
        ...packageDependencyAliases(),
        ...stylingDependencyAliases(),
      ],
    },
    ssr: {
      // Keep React and its server renderer on one runtime to avoid duplicate dispatchers.
      external: [],
      noExternal: ['@terra-symposium/styling', '@terra-symposium/boundaries', 'react-hook-form', /^@radix-ui\//],
    },
    server: { fs: { allow: [projectRoot, consumerRoot, packageRoot, resolve(packageRoot, '../styling')] } },
  },
});
