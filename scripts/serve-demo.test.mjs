import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';
import { createDemoServer } from './serve-demo.mjs';

const outer = mkdtempSync(join(tmpdir(), 'serve-demo-'));
const root = join(outer, 'browser');
mkdirSync(root);
writeFileSync(join(root, 'index.html'), '<html>INDEX</html>');
writeFileSync(join(outer, 'secret.txt'), 'TOP-SECRET');

const server = createDemoServer(root);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
test.after(() => server.close());

// raw request so encoded sequences are not normalised by a client
function raw(path) {
  return new Promise((resolve, reject) => {
    const s = net.connect(port, '127.0.0.1', () => s.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
    let data = '';
    s.on('data', (d) => (data += d));
    s.on('end', () => resolve({ status: Number(data.split(' ')[1]), body: data }));
    s.on('error', reject);
  });
}

test('binds to loopback only', () => {
  assert.equal(server.address().address, '127.0.0.1');
});

test('serves index.html for the base and deep links', async () => {
  const a = await raw('/preplume/');
  assert.equal(a.status, 200);
  assert.match(a.body, /INDEX/);
  const b = await raw('/preplume/questions');
  assert.match(b.body, /INDEX/);
});

for (const p of ['/preplume/..%2fsecret.txt', '/preplume/..%5csecret.txt', '/preplume/..%2f..%2fREADME.md', '/preplume/%2e%2e/secret.txt', '/preplume/../secret.txt']) {
  test(`does not escape the root: ${p}`, async () => {
    const r = await raw(p);
    assert.ok(![200].includes(r.status) || !r.body.includes('TOP-SECRET'));
    assert.doesNotMatch(r.body, /TOP-SECRET/);
    assert.ok(r.status === 404 || r.status === 400 || /INDEX/.test(r.body));
  });
}

test('a malformed percent escape gives 400 and the server keeps running', async () => {
  const r = await raw('/preplume/%E0%A4%A');
  assert.equal(r.status, 400);
  const ok = await raw('/preplume/');
  assert.equal(ok.status, 200);
});
