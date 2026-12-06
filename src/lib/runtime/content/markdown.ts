/**
 * src/lib/runtime/content/markdown.ts
 * Converts Markdown, code fences, and table markup used by Docs content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../../regex.mjs';

// hygiene-ignore single-use -- This exported JSON quoting helper is a module API used when Markdown output embeds attributes.
/**
 * JSON-quotes a string for use in an MDX or JSX attribute.
 *
 * @param val - String value to encode.
 *
 * @return JSON-quoted string literal suitable for embedding in an attribute.
 */
// @terra-test-source docs.content.markdown.quote
export const quote = (val: string): string => JSON.stringify(val);

/**
 * Escapes HTML metacharacters before text is emitted as Docs markup.
 *
 * @param val - Text to escape.
 *
 * @return Text with ampersands, angle brackets, quotes, and apostrophes replaced by HTML entities.
 */
// @terra-test-source docs.content.markdown.escape-html
const escHtml = (val: string): string =>
  val
    .replace(HygieneRegex.REGEX_G_REGEX_17(), '&amp;')
    .replace(HygieneRegex.REGEX_G_REGEX_23(), '&lt;')
    .replace(HygieneRegex.REGEX_G_REGEX_24(), '&gt;')
    .replace(HygieneRegex.REGEX_G_REGEX_5(), '&quot;')
    .replace(HygieneRegex.REGEX_G_REGEX_4(), '&#39;');

/*//////////////////////////////////////////////////
CODE SYNTAX
//////////////////////////////////////////////////*/

/**
 * Emits the optional language attribute used by serialized code fences.
 *
 * @param lang - Optional code-fence language label.
 *
 * @return A quoted `language` attribute for a non-empty label, or an empty string.
 */
// @terra-test-source docs.content.markdown.code-attrs
const codeAttrs = (lang?: string): string =>
  lang?.trim() ? ` language=${JSON.stringify(lang.trim())}` : '';

/**
 * Converts any code payload into a printable string before it is written into docs markup.
 *
 * @param val - Any code-like value to stringify.
 *
 * @return Printable code string used by the markdown and MDX serializers.
 *
 * @remarks
 * Prefers compact primitives and pretty-prints structured values.
 */
// @terra-test-source docs.content.markdown.stringify-code
export function stringifyCodeValue(val: unknown): string {
  if (typeof val === 'string') {
    let n = val;
    for (let i = 0; i < 16; i++) {
      const match = n.match(HygieneRegex.REGEX_S_S_S_S_REGEX());
      if (!match) break;
      const unwrapped = (match[1] ?? '')
        .replace(HygieneRegex.REGEX_G_REGEX_11(), '$1')
        .replace(HygieneRegex.REGEX_N_G_REGEX_2(), '\n');
      if (unwrapped === n) break;
      n = unwrapped;
    }
    return n.replace(
      HygieneRegex.REGEX_R_N_N_R_G_REGEX(),
      // @terra-test-source docs.content.markdown.stringify-code.escaped-newline-callback
      (m) => (m === '\\r' ? '\r' : '\n'),
    );
  }
  if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint')
    return String(val);
  if (val == null) return '';
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

/**
 * Serializes fenced code into the canonical `<Code>` JSX used by docs content.
 *
 * @param lang - Code fence language label.
 * @param val - Raw code text.
 *
 * @return Canonical `Code` JSX for the code block.
 *
 * @remarks
 * The code payload is HTML-escaped so it can round-trip through MDX safely.
 */
// @terra-test-source docs.content.markdown.code-jsx
export function codeJsx(lang: string | undefined, val: string): string {
  return `\n<Code${codeAttrs(lang)}>\n{\`
${val.replace(HygieneRegex.REGEX_G_REGEX_12(), '\\\\').replace(HygieneRegex.REGEX_G_REGEX_18(), '\\`').replace(HygieneRegex.REGEX_G_REGEX_16(), '\\$')}
\`}\n</Code>\n`;
}

/**
 * Serializes source-backed code as a self-closing `Code` JSX element.
 *
 * @param lang - Optional code-fence language label.
 * @param src - Source value used by the `Code` component to load code content.
 *
 * @return Canonical self-closing `Code` JSX with `language` and `source` attributes.
 */
// @terra-test-source docs.content.markdown.code-source-jsx
export const codeSrcJsx = (lang: string | undefined, src: string): string =>
  `\n<Code${codeAttrs(lang)} source=${quote(src)} />\n`;

/*//////////////////////////////////////////////////
TABLE HTML
//////////////////////////////////////////////////*/

/**
 * Removes the outer `|` characters from a pipe-table row while respecting escaped pipes.
 *
 * @param val - Pipe-delimited table row.
 * @param side - Boundary pipe to remove when present.
 *
 * @return Row with the requested outer pipe removed when present; an escaped trailing pipe is retained.
 */
// @terra-test-source docs.content.markdown.trim-pipe
const trimPipe = (val: string, side: 'start' | 'end'): string => {
  if (side === 'start' && val.startsWith('|')) return val.slice(1);
  if (side === 'end' && val.endsWith('|')) {
    let slashes = 0;
    for (let i = val.length - 2; i >= 0 && val[i] === '\\'; i--) slashes++;
    return slashes % 2 === 0 ? val.slice(0, -1) : val;
  }
  return val;
};

/**
 * Renders a markdown pipe table into HTML when the row widths and separator row are valid.
 *
 * @param md - Table markdown to render.
 * @param renderCell - Cell renderer used for each value.
 *
 * @return HTML table markup when the input is a valid pipe table, otherwise `null`.
 *
 * @remarks
 * Callers can supply a custom cell renderer to preserve nested markdown or JSX.
 */
// @terra-test-source docs.content.markdown.table-to-html
export const mdTableToHtml = (
  md: string,
  renderCell: (val: string) => string = escHtml,
): string | null => {
  const lines = md.replace(HygieneRegex.REGEX_R_N_G_REGEX(), '\n').trim().split('\n');
  if (
    lines.length < 2 ||
    lines.some(
      // @terra-test-source docs.content.markdown.table-empty-line-callback
      (l) => !l.trim(),
    )
  )
    return null;
  const rows = lines.map(
    // @terra-test-source docs.content.markdown.table-row-callback
    (l) => {
      const cells: string[] = [];
      let cell = '';
      let esc = false;
      for (const ch of trimPipe(trimPipe(l.trim(), 'start'), 'end')) {
        if (esc) {
          cell += ch;
          esc = false;
          continue;
        }
        if (ch === '\\') {
          esc = true;
          continue;
        }
        if (ch === '|') {
          cells.push(cell.trim());
          cell = '';
          continue;
        }
        cell += ch;
      }
      cells.push(cell.trim());
      return cells;
    },
  );
  const width = rows[0]?.length || 0;
  if (
    !width ||
    rows.some(
      // @terra-test-source docs.content.markdown.table-width-callback
      (r) => r.length !== width,
    ) ||
    !rows[1]?.every(
      // @terra-test-source docs.content.markdown.table-separator-cells-callback
      (v) => HygieneRegex.REGEX_3_U_REGEX().test(v.trim()),
    )
  )
    return null;

  // prettier-ignore
  // @terra-test-source docs.content.markdown.table-separator-callback
  const body = rows
    .slice(2)
    .map(
      // @terra-test-source docs.content.markdown.table-body-row-callback
      (r) =>
        `<tr>${r
          .map(
            // @terra-test-source docs.content.markdown.table-body-cell-callback
            (c) => `<td>${renderCell(c)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('');
  const header = (rows[0] ?? [])
    // @terra-test-source docs.content.markdown.table-header-cell-callback
    .map(renderCell)
    .map(
      // @terra-test-source docs.content.markdown.table-header-html-cell-callback
      (c) => `<th>${c}</th>`,
    )
    .join('');
  return `<table><thead><tr>${header}</tr></thead>${body ? `<tbody>${body}</tbody>` : ''}</table>`;
};

/*//////////////////////////////////////////////////
CONTENT SERIALIZATION
//////////////////////////////////////////////////*/

/**
 * Converts plain markdown into HTML for the serializer's fallback path.
 *
 * @param val - Markdown source to convert on the serializer fallback path.
 *
 * @return HTML for supported code fences, inline code, links, emphasis, and line breaks; an empty string for blank input.
 */
// @terra-test-source docs.content.markdown.render-markdown
export const renderMd = (val: string): string => {
  const text = val.trim();
  if (!text) return '';
  const code = text.match(HygieneRegex.REGEX_N_N_S_S_N_REGEX());
  if (code)
    return `<pre><code${code[1]?.trim() ? ` class="language-${escHtml(code[1].trim())}"` : ''}>${escHtml(code[2] || '')}</code></pre>`;
  const codes: string[] = [];
  const lines = text.split(HygieneRegex.REGEX_N_2_REGEX());
  // Protect inline code before escaping prose. Escaping first turns an
  // apostrophe into `&#39;`, then escaping the code span again turns it into
  // visible `&amp;#39;` text in table cells.
  let html = escHtml(
    text.replace(
      HygieneRegex.REGEX_G_REGEX_34(),
      // @terra-test-source docs.content.markdown.inline-code-callback
      (_, c: string) => {
        codes.push(`<code>${escHtml(c)}</code>`);
        return `__CODE_${codes.length - 1}__`;
      },
    ),
  )
    .replace(
      HygieneRegex.REGEX_G_REGEX_25(),
      // The source was already escaped before matching, including query-string ampersands.
      // @terra-test-source docs.content.markdown.link-callback
      (_, l: string, h: string) => `<a href="${h}">${l}</a>`,
    )
    .replace(HygieneRegex.REGEX_S_S_G_REGEX(), '<strong>$1</strong>')
    .replace(
      HygieneRegex.REGEX_N_G_REGEX(),
      // @terra-test-source docs.content.markdown.emphasis-callback
      (_, a: string, b: string, v: string) => `${a}<em>${b}</em>${v}`,
    )
    .replace(HygieneRegex.REGEX_N_G_REGEX_3(), '<br />');
  codes.forEach(
    // @terra-test-source docs.content.markdown.inline-code-restore-callback
    (c, i) => {
      html = html.replace(`__CODE_${i}__`, c);
    },
  );
  if (lines.length > 1)
    return lines
      .map(
        // @terra-test-source docs.content.markdown.paragraph-callback
        (l) => `<p>${renderMd(l)}</p>`,
      )
      .join('');
  return html;
};

/**
 * Formats raw table HTML with consistent indentation so docs tables round-trip cleanly.
 *
 * @param val - HTML markup to normalize when it contains a table.
 *
 * @return Line-normalized and indented table markup, or the original input when it contains no table.
 */
// @terra-test-source docs.content.markdown.format-table
export const fmtRawTable = (val: string): string => {
  if (!HygieneRegex.REGEX_TABLE_B_I_REGEX().test(val)) return val;
  let depth = 0;
  return val
    .replace(HygieneRegex.REGEX_S_N_S_G_REGEX(), ' ')
    .replace(HygieneRegex.REGEX_TD_TH_B_S_P_UL_OL_TABLE_PRE_DIV_B_GI_REGEX(), '$1')
    .replace(HygieneRegex.REGEX_TH_TD_S_TH_TD_B_GI_REGEX(), '$1\n')
    .replace(HygieneRegex.REGEX_P_UL_OL_PRE_DIV_S_TD_GI_REGEX(), '$1')
    .replace(HygieneRegex.REGEX_LI_S_LI_B_GI_REGEX(), '$1\n')
    .replace(HygieneRegex.REGEX_TABLE_THEAD_TBODY_TFOOT_TR_UL_OL_B_GI_REGEX(), '\n$1\n')
    .split('\n')
    .map(
      // @terra-test-source docs.content.markdown.format-table-trim-callback
      (l) => l.trim(),
    )
    .filter(Boolean)
    .map(
      // @terra-test-source docs.content.markdown.format-table-indent-callback
      (l) => {
        if (HygieneRegex.REGEX_TABLE_THEAD_TBODY_TFOOT_TR_TH_TD_UL_OL_B_IU_REGEX_2().test(l))
          depth = Math.max(0, depth - 1);
        if (HygieneRegex.REGEX_TABLE_THEAD_TBODY_TFOOT_TR_TH_TD_UL_OL_B_IU_REGEX().test(l)) depth++;
        return `${'\t'.repeat(depth)}${l}`;
      },
    )
    .join('\n');
};

/**
 * Identifies complete canonical HTML table markup.
 */
// @terra-test-source docs.content.markdown.table-tag
export const TABLE_TAG = HygieneRegex.REGEX_TABLE_THEAD_TBODY_TFOOT_TR_TH_TD_B_I_REGEX();

/**
 * Removes style markup from a table source block and trims surrounding whitespace.
 *
 * @param val - Complete table markup captured from a Docs source block.
 *
 * @return Trimmed table markup without style elements or style attributes.
 */
// @terra-test-source docs.content.markdown.atomic-table-html
export const atomicTableHtml = (val: string): string => {
  return val
    .replace(HygieneRegex.REGEX_STYLE_B_S_S_STYLE_S_GI_REGEX(), '')
    .replace(HygieneRegex.REGEX_SSTYLE_S_S_S_GI_REGEX(), '')
    .trim();
};
