#!/usr/bin/env node

const http = require('http');

const LISTEN_HOST = process.env.API_PROXY_HOST || '0.0.0.0';
const LISTEN_PORT = Number(process.env.API_PROXY_PORT || 8001);
const target = new URL(process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000');

if (target.protocol !== 'http:') {
  console.error(`API proxy only supports http targets, got ${target.origin}`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const headers = { ...req.headers, host: target.host };
  const proxyReq = http.request(
    {
      hostname: target.hostname,
      port: target.port || 80,
      path: req.url,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (error) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        code: 502,
        message: `PROXY_ERROR: Backend at ${target.origin} is unreachable (${error.message}).`,
        data: null,
      })
    );
  });

  req.on('error', () => proxyReq.destroy());
  req.pipe(proxyReq);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`API proxy port ${LISTEN_PORT} is already in use.`);
  } else {
    console.error(`API proxy error: ${error.message}`);
  }
  process.exit(1);
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(`API proxy listening on http://${LISTEN_HOST}:${LISTEN_PORT} -> ${target.origin}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
