/**
 * src/lib/docs/hue-style.ts
 * Provides a server-rendered fallback for Docs' Styling hue tokens.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { hueStyle } from '@terra-symposium/styling';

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
export function docsHueStyle(hue: number | null): CSSProperties {
  return hueStyle(hue) as CSSProperties;
}
