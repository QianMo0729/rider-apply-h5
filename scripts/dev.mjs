// Local server with the same routing, compression and headers as deploy/nginx.conf.template.
//   npm run dev     rebuilds on every page load
//   npm start       serves the existing dist/
import { createServer, request as forward } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from './build.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT ?? 8080);
const api = new URL(process.env.API_ORIGIN ?? 'http://127.0.0.1:8000');
const rebuild = !process.argv.includes('--dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
};

function proxy(req, res) {
  const upstream = forward(
    { host: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } },
    (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'bad_gateway', message: /^en\b/i.test(req.headers['accept-language'] ?? '') ? 'Service unavailable. Try again later.' : '服务暂时连不上，请稍后再试' }));
  });
  req.pipe(upstream);
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://local');
  if (pathname.startsWith('/api/v1/')) return proxy(req, res);
  try {
    const file = /^\/en\/?$/.test(pathname) ? 'en/index.html' : /^\/(assets\/[\w.-]+|sw\.js|icon\.svg|licenses\.txt)$/.test(pathname) ? pathname.slice(1) : 'index.html';
    if (file === 'index.html' && extname(pathname)) {
      res.writeHead(404).end();
      return;
    }
    if (rebuild && file.endsWith('index.html')) await build();
    const body = await readFile(join(dist, file));
    const gzip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, {
      ...HEADERS,
      'Content-Type': TYPES[extname(file)],
      'Cache-Control': file.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      Vary: 'Accept-Encoding',
      ...(gzip && { 'Content-Encoding': 'gzip' }),
    });
    res.end(gzip ? gzipSync(body) : body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end(String(e));
  }
});

server.listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((n) => n?.family === 'IPv4' && !n.internal)?.address;
  console.log(`H5   http://localhost:${port}/?source_channel=local_dev`);
  console.log(`English   http://localhost:${port}/en/?source_channel=local_dev`);
  if (lan) console.log(`手机 / Mobile http://${lan}:${port}/?source_channel=local_dev`);
});
