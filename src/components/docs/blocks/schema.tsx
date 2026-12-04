/**
 * src/components/docs/blocks/schema.tsx
 * Shared Docs block schemas, defaults, icons, and image Markdown helpers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';
import {
  Image,
  FunctionMath,
  Catalog,
  Code as CodeIcon,
  DecisionNode,
  Heading,
  InformationSquare,
  Link,
  Table as AccordionIcon,
  TableSplit,
  TextFont,
  WatsonHealthStackedScrolling_1,
} from '@carbon/icons-react';

// TYPES
import type { DocsEditorBlockType, RichBlock } from '../../../lib/types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/* Block schema and default values. */
export const DOCS_BLOCK_FIELDS: Record<
  DocsEditorBlockType,
  {
    name: string;
    type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  }[]
> = {
  table: [
    { name: 'header', type: 'string' },
    { name: 'rows', type: 'array' },
    { name: 'markdown', type: 'string' },
  ],
  callout: [
    { name: 'kind', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'content', type: 'array' },
    { name: 'markdown', type: 'string' },
  ],
  code: [
    { name: 'language', type: 'string' },
    { name: 'source', type: 'string' },
    { name: 'value', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  docImage: [
    { name: 'alt', type: 'string' },
    { name: 'url', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'width', type: 'string' },
    { name: 'height', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  embed: [
    { name: 'src', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'width', type: 'string' },
    { name: 'height', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  math: [
    { name: 'code', type: 'string' },
    { name: 'inline', type: 'boolean' },
    { name: 'markdown', type: 'string' },
  ],
  nodes: [
    { name: 'nodes', type: 'array' },
    { name: 'edges', type: 'array' },
    { name: 'direction', type: 'string' },
    { name: 'height', type: 'number' },
    { name: 'nodeSep', type: 'number' },
    { name: 'rankSep', type: 'number' },
    { name: 'proximityConnect', type: 'boolean' },
    { name: 'markdown', type: 'string' },
  ],
  quiz: [{ name: 'data', type: 'object' }],
  raw: [{ name: 'markdown', type: 'string' }],
  tsDocs: [
    { name: 'scope', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Creates a fresh default payload for one supported Docs editor block type.
 *
 * @param type Editor block type to initialize.
 *
 * @returns A cloned rich block with its required fields and empty editable content.
 */
export function defaultDocsBlock(type: DocsEditorBlockType): RichBlock {
  return structuredClone(
    {
      table: { _type: 'table', header: 'Table', rows: [] },
      callout: { _type: 'callout', kind: 'info', title: 'Note', content: [] },
      code: { _type: 'code', language: 'text', value: '' },
      docImage: { _type: 'docImage', alt: '', url: '' },
      embed: { _type: 'embed', src: '', title: '' },
      math: { _type: 'math', code: '', inline: false },
      nodes: { _type: 'nodes', nodes: [], edges: [], direction: 'TB' },
      quiz: { _type: 'quiz' },
      raw: { _type: 'raw', markdown: '' },
      tsDocs: { _type: 'tsDocs', scope: '' },
    }[type],
  );
}

/**
 * Maps each registered Docs block type to its editor picker icon.
 */
export const DOCS_BLOCK_ICONS = {
  accordion: AccordionIcon,
  callout: InformationSquare,
  code: CodeIcon,
  docImage: Image,
  embed: Link,
  heading: Heading,
  math: FunctionMath,
  nodes: DecisionNode,
  quiz: Catalog,
  paragraph: TextFont,
  raw: CodeIcon,
  table: TableSplit,
  tabs: WatsonHealthStackedScrolling_1,
  tsDocs: Catalog,
} as const;

/**
 * Formats an image source and alternate text as a Markdown image.
 *
 * @param src Image URL or relative source path.
 * @param alt Alternate text shown when the image cannot be displayed.
 *
 * @returns A Markdown image reference surrounded by line breaks.
 */
export function toImgMd(src: string, alt = ''): string {
  return `\n![${alt.replaceAll('[', '').replaceAll(']', '').trim()}](<${src}>)\n`;
}

/**
 * Derives readable alternate text from an attachment filename.
 *
 * @param v Attachment filename, with or without an extension.
 *
 * @returns The filename without its extension, with separators replaced by spaces.
 */
export function toImgAlt(v: string): string {
  return v
    .replace(/\.[^.]+$/u, '')
    .replace(HygieneRegex.REGEX_G_REGEX_8(), ' ')
    .trim();
}
