let cachedAppPromise = null;

async function getServerApp() {
  if (!cachedAppPromise) {
    cachedAppPromise = import('./_server.mjs')
      .then((mod) => mod.default)
      .catch((err) => {
        cachedAppPromise = null;
        throw err;
      });
  }
  return cachedAppPromise;
}

export default async function handler(req, res) {
  let app;
  try {
    app = await getServerApp();
  } catch (loadErr) {
    console.error('[Vercel API Boot Error]', loadErr);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            loadErr instanceof Error
              ? `API initialization failed: ${loadErr.message}`
              : 'API initialization failed.',
        })
      );
    }
    return;
  }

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
      console.error('[Vercel API Handler Error]', err);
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
