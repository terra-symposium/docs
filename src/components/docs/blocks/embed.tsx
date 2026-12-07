/**
 * src/components/docs/blocks/embed.tsx
 * Embedded media block renderer.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import * as HygieneRegex from '../../../lib/regex.mjs';

// TYPES
import type { DocsBlock } from '../../../lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Converts recognized YouTube links to embed URLs and renders other sources in an iframe unchanged.
 *
 * @param block External source URL, title, and optional frame dimensions.
 *
 * @return The embedded frame, or `null` when the block has no source URL.
 */
export function Embed({ block }: { block: DocsBlock<'embed'> }): JSX.Element | null {
  // VALIDATION
  if (!block.src) return null;
  let embedSrc = block.src;

  // INIT
  try {
    const url = new URL(block.src);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId: string | undefined;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const [, route, routeId] = url.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/) ?? [];
      if (route) videoId = routeId;
      else if (url.pathname === '/watch') videoId = url.searchParams.get('v') ?? undefined;
    } else if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0];
    }
    if (videoId && /^[\w-]+$/.test(videoId)) {
      const embed = new URL(
        `https://${host === 'youtube-nocookie.com' ? 'www.youtube-nocookie.com' : 'www.youtube.com'}/embed/${videoId}`,
      );
      for (const param of ['list', 'index', 'playsinline', 'rel']) {
        const val = url.searchParams.get(param);
        if (val) embed.searchParams.set(param, val);
      }
      const time = url.searchParams.get('start') ?? url.searchParams.get('t');
      let seconds: number | undefined;
      if (time && HygieneRegex.DIGITS_ONLY_REGEX().test(time)) seconds = Number(time);
      else if (time) {
        const match = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
        if (match?.[0]) {
          const duration =
            Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
          if (duration > 0) seconds = duration;
        }
      }
      if (seconds !== undefined) embed.searchParams.set('start', String(seconds));
      embedSrc = embed.toString();
    }
  } catch {
    // Keep the source URL when it cannot be parsed.
  }

  // RENDER
  return (
    <ErrBoundary name="Embed">
      <iframe
        className="my-6 w-full border-0"
        src={embedSrc}
        title={block.title ?? block.src}
        style={{
          height: block.height ?? '500px',
          width: block.width ?? '100%',
        }}
      />
    </ErrBoundary>
  );
}

Object.assign(Embed, { displayName: 'DocsEmbed' });
