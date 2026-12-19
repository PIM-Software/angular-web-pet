import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
const host = process.env.PREVIEW_IPV6 === '1' ? '::1' : '127.0.0.1';
const root = resolve(process.env.PREVIEW_ROOT ?? 'dist/angular-web-pet-demo/browser');
const base = process.env.PREVIEW_BASE ?? '/';
if (!base.startsWith('/') || !base.endsWith('/'))
  throw new Error('Preview base must start and end with /');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};
createServer((request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (!url.pathname.startsWith(base)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    const path = url.pathname.slice(base.length) || 'index.html';
    const file = resolve(root, './' + decodeURIComponent(path));
    if (!file.startsWith(root + sep) || !statSync(file).isFile()) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    const stream = createReadStream(file);
    stream.on('error', () => response.destroy());
    stream.pipe(response);
  } catch {
    response.writeHead(404, { 'Cache-Control': 'no-store' });
    response.end('Not found');
  }
}).listen(Number(process.env.PREVIEW_PORT ?? 4208), host, () =>
  console.log(
    'Production preview on http://' +
      (host === '::1' ? '[::1]' : host) +
      ':' +
      (process.env.PREVIEW_PORT ?? 4208)
  )
);
