/**
 * src/lib/docs/hue-style.ts
 * Provides a server-rendered fallback for Docs' Styling hue tokens.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { colors, invert } from '@terra-symposium/styling';

// TYPES
import type { CSSProperties } from 'react';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Creates both hue palettes inline so Docs is themed before React effects run.
 * CSS selects the active palette from the user's color scheme on the first paint.
 *
 * @param hue - Host accent hue, or `null` for the neutral palette.
 *
 * @returns Inline CSS variables for the initial Docs theme.
 */
// @terra-test-source docs.workspace.theme.build
export function docsHueStyle(hue: number | null): CSSProperties {
  const [primary, baseGray] = colors(hue);
  const [secondary, gray] = hue === null ? [baseGray, baseGray] : colors(invert(hue));
  const style: Record<string, string> = { '--hue': String(hue ?? 0) };
  for (let index = 0; index < 12; index++) {
    const step = index + 1;
    style[`--primaryLight${step}`] = primary.light[index]!;
    style[`--primaryDark${step}`] = primary.dark[index]!;
    style[`--secondaryLight${step}`] = secondary.light[index]!;
    style[`--secondaryDark${step}`] = secondary.dark[index]!;
    style[`--grayLight${step}`] = gray.light[index]!;
    style[`--grayDark${step}`] = gray.dark[index]!;
  }
  return style as CSSProperties;
}
