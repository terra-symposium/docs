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
 * Creates the light palette inline so Docs remains themed before React effects run.
 * Styling's `applyHue` replaces these values with the active light or dark palette
 * after hydration; the semantic aliases continue to follow those token variables.
 *
 * @param hue - Host accent hue, or `null` for the neutral palette.
 *
 * @returns Inline CSS variables for the initial Docs theme.
 */
export function docsHueStyle(hue: number | null): CSSProperties {
  const [primary, baseGray] = colors(hue);
  const [secondary, gray] = hue === null ? [baseGray, baseGray] : colors(invert(hue));
  const style: Record<string, string> = {
    '--hue': String(hue ?? 0),
    '--background': 'rgb(var(--primary-1))',
    '--foreground': 'rgb(var(--primary-12))',
    '--ring': 'rgb(var(--primary-8))',
  };
  for (let i = 0; i < 12; i += 1) {
    const step = i + 1;
    style[`--primary-${step}`] = primary.light[i]!;
    style[`--secondary-${step}`] = secondary.light[i]!;
    style[`--gray-${step}`] = gray.light[i]!;
  }
  return style as CSSProperties;
}
