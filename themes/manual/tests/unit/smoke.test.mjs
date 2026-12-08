/** tests/smoke.sh, run against a stand-in for tests/serve.sh that serves one fixed page. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const SERVER = `
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
const page = readFileSync(new URL('page.html', import.meta.url));
createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page)).listen(process.env.PORT);
`;

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

/** Runs smoke.sh with `page` as the served index page. */
async function smoke(page) {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), 'manual-smoke-'));
  try {
    copyFileSync(new URL('../smoke.sh', import.meta.url), join(dir, 'smoke.sh'));
    writeFileSync(join(dir, 'serve.sh'), 'exec node "$(dirname "$0")/server.mjs"\n');
    writeFileSync(join(dir, 'server.mjs'), SERVER);
    writeFileSync(join(dir, 'page.html'), page);
    return spawnSync('bash', [join(dir, 'smoke.sh')], {
      env: { ...process.env, PORT: String(port), SMOKE_TIMEOUT: '30' },
      encoding: 'utf8',
      timeout: 60_000,
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a page that links no stylesheet fails with a message', async () => {
  const { status, stderr } = await smoke(
    '<!DOCTYPE html><html><head><title>Welcome · QuantEcon Translation Manual</title></head><body>' +
      '<h1>Translating QuantEcon lectures</h1>' +
      '<p>QuantEcon writes its lecture series in English and publishes them in other languages too.</p>' +
      '</body></html>',
  );
  assert.equal(status, 1);
  assert.match(stderr, /smoke: FAIL: the index page links no stylesheet from _assets\//);
});
