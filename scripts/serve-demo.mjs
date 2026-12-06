// Tiny static server that mimics GitHub Pages for the demo build:
//   node scripts/serve-demo.mjs [dir=web/dist/demo/browser] [port=4300]
// Serves <dir> under /preplume/ and falls back to index.html (like 404.html on Pages).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'web/dist/demo/browser');
const port = Number(process.argv[3] ?? 4300);
const base = '/preplume/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!path.startsWith(base)) {
    res.writeHead(404).end('Not found (the demo lives under /preplume/)');
    return;
  }
  const rel = normalize(path.slice(base.length)).replace(/^(\.\.[\/])+/, '');
  const send = async (file, status) => {
    const body = await readFile(file);
    res.writeHead(status, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  };
  try {
    await send(join(root, rel === '.' ? 'index.html' : rel), 200);
  } catch {
    await send(join(root, 'index.html'), 404);
  }
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}${base}`));
