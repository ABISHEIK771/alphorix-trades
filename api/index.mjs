import app from './_server.mjs';

export default function handler(req, res) {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    res.once('finish', done);
    res.once('close', done);

    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const rewrittenPath = urlObj.searchParams.get('__path');
      if (rewrittenPath) {
        urlObj.searchParams.delete('__path');
        const qs = urlObj.searchParams.toString();
        req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
      }

      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (contentType.includes('application/json')) {
        try {
          const preBody = req.body;
          if (preBody !== undefined) {
            if (typeof preBody === 'string') {
              const parsed = preBody.trim() ? JSON.parse(preBody) : {};
              Object.defineProperty(req, 'body', {
                value: parsed,
                writable: true,
                configurable: true,
                enumerable: true,
              });
            }
            req._body = true;
          }
        } catch (bodyErr) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: bodyErr instanceof Error ? bodyErr.message : 'Invalid JSON request body.',
            })
          );
          done();
          return;
        }
      }

      app(req, res, (err) => {
        if (err && !res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Serverless API handler error.',
            })
          );
        }
        done();
      });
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
      done();
    }
  });
}
