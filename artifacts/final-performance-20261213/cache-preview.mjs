import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';
import { createGzip } from 'node:zlib';
const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3]);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  let file = pathname === '/' ? path.join(root, 'index.html') : path.resolve(root, `.${pathname}`);
  if (!file.startsWith(`${root}${path.sep}`)) { res.writeHead(400).end(); return; }
  try { if (!statSync(file).isFile()) throw new Error(); }
  catch { file = path.join(root, 'index.html'); }
  const ext = path.extname(file);
  res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream');
  res.setHeader('Cache-Control', ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable');
  const gzip = ['.js', '.css'].includes(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '');
  if (gzip) res.setHeader('Content-Encoding', 'gzip');
  if (req.method === 'HEAD') { res.writeHead(200).end(); return; }
  const stream = createReadStream(file);
  if (gzip) stream.pipe(createGzip()).pipe(res); else stream.pipe(res);
}).listen(port, '127.0.0.1');
