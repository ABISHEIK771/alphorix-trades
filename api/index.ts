import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../server.ts';

type VercelRequest = IncomingMessage & {
  url?: string;
  body?: unknown;
  _body?: boolean;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const rewrittenPath = urlObj.searchParams.get('__path');
    if (rewrittenPath) {
      urlObj.searchParams.delete('__path');
      const qs = urlObj.searchParams.toString();
      req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
    }

    // If Vercel runtime pre-parsed JSON body, mark _body=true so express.json() does not stall on an already-consumed stream
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('application/json') && req.body !== undefined) {
      if (typeof req.body === 'string') {
        try {
          req.body = req.body.trim() ? JSON.parse(req.body) : {};
        } catch {
          // Leave string as-is so downstream validation handles cleanly
        }
      }
      req._body = true;
    }

    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Serverless API handler error.',
        })
      );
    }
    return undefined;
  }
}
