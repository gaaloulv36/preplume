// Tiny static server that mimics GitHub Pages for the demo build:
//   node scripts/serve-demo.mjs [dir=web/dist/demo/browser] [port=4300]
// Serves <dir> under /preplume/ on 127.0.0.1 and falls back to index.html (like 404.html on Pages).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = '/preplume/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

function inside(root, file) {
  const r = process.platform === 'win32' ? root.toLowerCase() : root;
  const f = process.platform === 'win32' ? file.toLowerCase() : file;
  return f === r || f.startsWith(r + sep);
}

export function createDemoServer(rootDir) {
  const root = resolve(rootDir);
  return createServer(async (req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }
    if (!path.startsWith(base)) {
      res.writeHead(404).end('Not found (the demo lives under /preplume/)');
      return;
    }
    const file = resolve(root, path.slice(base.length));
    if (!inside(root, file)) {
      res.writeHead(404).end('Not found');
      return;
    }
    const send = async (f, status) => {
      const body = await readFile(f);
      res.writeHead(status, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }).end(body);
    };
    try {
      await send(file === root ? resolve(root, 'index.html') : file, 200);
    } catch {
      try {
        await send(resolve(root, 'index.html'), 404);
      } catch {
        res.writeHead(404).end('Not found');
      }
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'web/dist/demo/browser';
  const port = Number(process.argv[3] ?? 4300);
  createDemoServer(dir).listen(port, '127.0.0.1', () =>
    console.log(`Serving ${resolve(dir)} at http://localhost:${port}${base}`));
}
