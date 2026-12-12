// Minimaler statischer Server für Vorschau und End-to-End-Tests (keine Abhängigkeiten).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

export function serve(dir, port, httpModule = http, prefix = '/') {
  const server = httpModule.createServer((req, res) => {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (prefix !== '/' && url.startsWith(prefix)) url = '/' + url.slice(prefix.length);
    let file = path.join(dir, url);
    if (!file.startsWith(path.resolve(dir))) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': types[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(port);
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = path.resolve(process.argv[2] || 'dist');
  const port = Number(process.argv[3] || 4173);
  const prefix = process.argv[4] || '/';
  serve(dir, port, http, prefix);
  console.log(`Vorschau: http://localhost:${port}${prefix}`);
}
