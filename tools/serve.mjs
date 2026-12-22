// Tiny static server: `npm start`, then open the printed address.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.json': 'application/json' };

export function serve(port = 5173) {
  const server = http.createServer(async (req, res) => {
    try {
      let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (file !== root && !file.startsWith(root + path.sep)) throw 0;
      if (path.relative(root, file).split(path.sep).some(p => p.startsWith('.'))) throw 0;
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  return new Promise((ok, fail) => {
    server.on('error', e => e.code === 'EADDRINUSE' && port < 5273 ? ok(serve(port + 1)) : fail(e));
    server.listen(port, '127.0.0.1', () => ok({ server, port }));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await serve(+process.env.PORT || 5173);
  console.log(`\n  UNRUNG is ready:  http://localhost:${port}\n`);
}
