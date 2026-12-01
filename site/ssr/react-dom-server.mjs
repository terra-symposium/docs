import { createRequire } from 'node:module';

const runtime = createRequire(import.meta.url)('react-dom/server');

export default runtime;
export const {
  renderToNodeStream,
  renderToPipeableStream,
  renderToReadableStream,
  renderToStaticMarkup,
  renderToString,
  resume,
  resumeAndPrerender,
  resumeToPipeableStream,
  version,
} = runtime;
