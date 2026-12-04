/**
 * src/components/docs/blocks/text.tsx
 * Portable Text paragraph and heading rendering.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import React from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders Portable Text paragraphs and headings with Docs prose styles.
 *
 * @param children Rendered Portable Text children.
 * @param val Portable Text block metadata, including its style and child data.
 * @param id Optional stable heading identifier.
 *
 * @returns A paragraph, heading, or fragment for the requested block style.
 */
export function DocsTextBlock({
  children,
  value: val,
  id,
}: {
  children: React.ReactNode;
  value?: {
    style?: string;
    children?: unknown[];
  };
  id?: string;
}): React.JSX.Element {
  const style = val?.style ?? 'normal';
  if (style === 'normal') {
    // hygiene-ignore single-use -- Keep the child check named because it selects the text block rendering path.
    const hasEmbeddedChild =
      Array.isArray(val?.children) &&
      val.children.some(
        (child) =>
          child !== null &&
          typeof child === 'object' &&
          '_type' in child &&
          child._type !== 'span' &&
          child._type !== 'definition',
      );
    return hasEmbeddedChild ? (
      <>{children}</>
    ) : (
      <p id={id} className="text-base first:mt-0">
        {children}
      </p>
    );
  }
  if (style === 'h1')
    return (
      <h1 id={id} className="text-2xl font-bold first:mt-0">
        {children}
      </h1>
    );
  if (style === 'h2')
    return (
      <h2 id={id} className="mb-3 text-xl font-bold first:mt-0">
        {children}
      </h2>
    );
  if (style === 'h3')
    return (
      <h3 id={id} className="text-lg font-bold first:mt-0">
        {children}
      </h3>
    );
  if (style === 'code')
    return (
      <pre
        id={id}
        className="max-w-full overflow-x-auto overflow-y-hidden whitespace-pre break-normal rounded bg-gray-800 p-4 text-white first:mt-0"
      >
        {children}
      </pre>
    );
  if (style === 'blockquote') return <blockquote id={id}>{children}</blockquote>;
  if (style === 'h4') return <h4 id={id}>{children}</h4>;
  if (style === 'h5') return <h5 id={id}>{children}</h5>;
  if (style === 'h6') return <h6 id={id}>{children}</h6>;
  return (
    <p id={id} className="text-base first:mt-0">
      {children}
    </p>
  );
}

export const docsTextBlocks = {
  normal: DocsTextBlock,
  h1: DocsTextBlock,
  h2: DocsTextBlock,
  h3: DocsTextBlock,
  h4: DocsTextBlock,
  h5: DocsTextBlock,
  h6: DocsTextBlock,
  blockquote: DocsTextBlock,
  code: DocsTextBlock,
};
