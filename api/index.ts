import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../server.ts';

export default function handler(
  req: IncomingMessage & { url?: string },
  res: ServerResponse
) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const rewrittenPath = urlObj.searchParams.get('__path');
    if (rewrittenPath) {
      urlObj.searchParams.delete('__path');
      const qs = urlObj.searchParams.toString();
      req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
    }
  } catch {
    // Keep original req.url if URL parsing fails
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
